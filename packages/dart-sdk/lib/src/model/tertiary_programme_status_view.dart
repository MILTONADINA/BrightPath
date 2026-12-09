//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_programme_status_view.g.dart';

/// TertiaryProgrammeStatusView
///
/// Properties:
/// * [state]
/// * [effectiveFrom]
/// * [effectiveTo]
@BuiltValue()
abstract class TertiaryProgrammeStatusView
    implements
        Built<TertiaryProgrammeStatusView, TertiaryProgrammeStatusViewBuilder> {
  @BuiltValueField(wireName: r'state')
  TertiaryProgrammeStatusViewStateEnum get state;
  // enum stateEnum {  DEFERRED,  ACTIVE,  };

  @BuiltValueField(wireName: r'effective_from')
  Date? get effectiveFrom;

  @BuiltValueField(wireName: r'effective_to')
  Date? get effectiveTo;

  TertiaryProgrammeStatusView._();

  factory TertiaryProgrammeStatusView([
    void updates(TertiaryProgrammeStatusViewBuilder b),
  ]) = _$TertiaryProgrammeStatusView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryProgrammeStatusViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryProgrammeStatusView> get serializer =>
      _$TertiaryProgrammeStatusViewSerializer();
}

class _$TertiaryProgrammeStatusViewSerializer
    implements PrimitiveSerializer<TertiaryProgrammeStatusView> {
  @override
  final Iterable<Type> types = const [
    TertiaryProgrammeStatusView,
    _$TertiaryProgrammeStatusView,
  ];

  @override
  final String wireName = r'TertiaryProgrammeStatusView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryProgrammeStatusView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(TertiaryProgrammeStatusViewStateEnum),
    );
    yield r'effective_from';
    yield object.effectiveFrom == null
        ? null
        : serializers.serialize(
            object.effectiveFrom,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'effective_to';
    yield object.effectiveTo == null
        ? null
        : serializers.serialize(
            object.effectiveTo,
            specifiedType: const FullType.nullable(Date),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryProgrammeStatusView object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required TertiaryProgrammeStatusViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryProgrammeStatusViewStateEnum,
                    ),
                  )
                  as TertiaryProgrammeStatusViewStateEnum;
          result.state = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(Date),
                  )
                  as Date?;
          if (valueDes == null) continue;
          result.effectiveTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryProgrammeStatusView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryProgrammeStatusViewBuilder();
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

class TertiaryProgrammeStatusViewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DEFERRED')
  static const TertiaryProgrammeStatusViewStateEnum DEFERRED =
      _$tertiaryProgrammeStatusViewStateEnum_DEFERRED;
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const TertiaryProgrammeStatusViewStateEnum ACTIVE =
      _$tertiaryProgrammeStatusViewStateEnum_ACTIVE;

  static Serializer<TertiaryProgrammeStatusViewStateEnum> get serializer =>
      _$tertiaryProgrammeStatusViewStateEnumSerializer;

  const TertiaryProgrammeStatusViewStateEnum._(String name) : super(name);

  static BuiltSet<TertiaryProgrammeStatusViewStateEnum> get values =>
      _$tertiaryProgrammeStatusViewStateEnumValues;
  static TertiaryProgrammeStatusViewStateEnum valueOf(String name) =>
      _$tertiaryProgrammeStatusViewStateEnumValueOf(name);
}
