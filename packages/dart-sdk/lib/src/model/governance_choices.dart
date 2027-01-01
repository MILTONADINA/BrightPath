//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/governance_choice.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governance_choices.g.dart';

/// GovernanceChoices
///
/// Properties:
/// * [pagination]
/// * [items]
/// * [after]
@BuiltValue()
abstract class GovernanceChoices
    implements Built<GovernanceChoices, GovernanceChoicesBuilder> {
  @BuiltValueField(wireName: r'pagination')
  GovernanceChoicesPaginationEnum get pagination;
  // enum paginationEnum {  LIVE_KEYSET,  };

  @BuiltValueField(wireName: r'items')
  BuiltList<GovernanceChoice> get items;

  @BuiltValueField(wireName: r'after')
  String? get after;

  GovernanceChoices._();

  factory GovernanceChoices([void updates(GovernanceChoicesBuilder b)]) =
      _$GovernanceChoices;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernanceChoicesBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernanceChoices> get serializer =>
      _$GovernanceChoicesSerializer();
}

class _$GovernanceChoicesSerializer
    implements PrimitiveSerializer<GovernanceChoices> {
  @override
  final Iterable<Type> types = const [GovernanceChoices, _$GovernanceChoices];

  @override
  final String wireName = r'GovernanceChoices';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernanceChoices object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'pagination';
    yield serializers.serialize(
      object.pagination,
      specifiedType: const FullType(GovernanceChoicesPaginationEnum),
    );
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [FullType(GovernanceChoice)]),
    );
    if (object.after != null) {
      yield r'after';
      yield serializers.serialize(
        object.after,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    GovernanceChoices object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required GovernanceChoicesBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'pagination':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(GovernanceChoicesPaginationEnum),
          ) as GovernanceChoicesPaginationEnum;
          result.pagination = valueDes;
          break;
        case r'items':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(BuiltList, [FullType(GovernanceChoice)]),
          ) as BuiltList<GovernanceChoice>;
          result.items.replace(valueDes);
          break;
        case r'after':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.after = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GovernanceChoices deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernanceChoicesBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class GovernanceChoicesPaginationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LIVE_KEYSET')
  static const GovernanceChoicesPaginationEnum LIVE_KEYSET =
      _$governanceChoicesPaginationEnum_LIVE_KEYSET;

  static Serializer<GovernanceChoicesPaginationEnum> get serializer =>
      _$governanceChoicesPaginationEnumSerializer;

  const GovernanceChoicesPaginationEnum._(String name) : super(name);

  static BuiltSet<GovernanceChoicesPaginationEnum> get values =>
      _$governanceChoicesPaginationEnumValues;
  static GovernanceChoicesPaginationEnum valueOf(String name) =>
      _$governanceChoicesPaginationEnumValueOf(name);
}
