//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'disclosure_decision_dto.g.dart';

/// DisclosureDecisionDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [decidedAt]
@BuiltValue()
abstract class DisclosureDecisionDto
    implements Built<DisclosureDecisionDto, DisclosureDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  DisclosureDecisionDtoStateEnum get state;
  // enum stateEnum {  APPROVED,  REJECTED,  };

  @BuiltValueField(wireName: r'decided_at')
  DateTime? get decidedAt;

  DisclosureDecisionDto._();

  factory DisclosureDecisionDto([
    void updates(DisclosureDecisionDtoBuilder b),
  ]) = _$DisclosureDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DisclosureDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DisclosureDecisionDto> get serializer =>
      _$DisclosureDecisionDtoSerializer();
}

class _$DisclosureDecisionDtoSerializer
    implements PrimitiveSerializer<DisclosureDecisionDto> {
  @override
  final Iterable<Type> types = const [
    DisclosureDecisionDto,
    _$DisclosureDecisionDto,
  ];

  @override
  final String wireName = r'DisclosureDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DisclosureDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(DisclosureDecisionDtoStateEnum),
    );
    yield r'decided_at';
    yield object.decidedAt == null
        ? null
        : serializers.serialize(
            object.decidedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    DisclosureDecisionDto object, {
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
    required DisclosureDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DisclosureDecisionDtoStateEnum,
                    ),
                  )
                  as DisclosureDecisionDtoStateEnum;
          result.state = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DisclosureDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DisclosureDecisionDtoBuilder();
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

class DisclosureDecisionDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const DisclosureDecisionDtoStateEnum APPROVED =
      _$disclosureDecisionDtoStateEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const DisclosureDecisionDtoStateEnum REJECTED =
      _$disclosureDecisionDtoStateEnum_REJECTED;

  static Serializer<DisclosureDecisionDtoStateEnum> get serializer =>
      _$disclosureDecisionDtoStateEnumSerializer;

  const DisclosureDecisionDtoStateEnum._(String name) : super(name);

  static BuiltSet<DisclosureDecisionDtoStateEnum> get values =>
      _$disclosureDecisionDtoStateEnumValues;
  static DisclosureDecisionDtoStateEnum valueOf(String name) =>
      _$disclosureDecisionDtoStateEnumValueOf(name);
}
