//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_decide_exception_dto.g.dart';

/// TertiaryDecideExceptionDto
///
/// Properties:
/// * [intentId]
/// * [outcome]
/// * [reason]
@BuiltValue()
abstract class TertiaryDecideExceptionDto
    implements
        Built<TertiaryDecideExceptionDto, TertiaryDecideExceptionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'outcome')
  TertiaryDecideExceptionDtoOutcomeEnum get outcome;
  // enum outcomeEnum {  APPROVED,  REJECTED,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  TertiaryDecideExceptionDto._();

  factory TertiaryDecideExceptionDto([
    void updates(TertiaryDecideExceptionDtoBuilder b),
  ]) = _$TertiaryDecideExceptionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryDecideExceptionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryDecideExceptionDto> get serializer =>
      _$TertiaryDecideExceptionDtoSerializer();
}

class _$TertiaryDecideExceptionDtoSerializer
    implements PrimitiveSerializer<TertiaryDecideExceptionDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryDecideExceptionDto,
    _$TertiaryDecideExceptionDto,
  ];

  @override
  final String wireName = r'TertiaryDecideExceptionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryDecideExceptionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(TertiaryDecideExceptionDtoOutcomeEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryDecideExceptionDto object, {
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
    required TertiaryDecideExceptionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryDecideExceptionDtoOutcomeEnum,
                    ),
                  )
                  as TertiaryDecideExceptionDtoOutcomeEnum;
          result.outcome = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryDecideExceptionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryDecideExceptionDtoBuilder();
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

class TertiaryDecideExceptionDtoOutcomeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVED')
  static const TertiaryDecideExceptionDtoOutcomeEnum APPROVED =
      _$tertiaryDecideExceptionDtoOutcomeEnum_APPROVED;
  @BuiltValueEnumConst(wireName: r'REJECTED')
  static const TertiaryDecideExceptionDtoOutcomeEnum REJECTED =
      _$tertiaryDecideExceptionDtoOutcomeEnum_REJECTED;

  static Serializer<TertiaryDecideExceptionDtoOutcomeEnum> get serializer =>
      _$tertiaryDecideExceptionDtoOutcomeEnumSerializer;

  const TertiaryDecideExceptionDtoOutcomeEnum._(String name) : super(name);

  static BuiltSet<TertiaryDecideExceptionDtoOutcomeEnum> get values =>
      _$tertiaryDecideExceptionDtoOutcomeEnumValues;
  static TertiaryDecideExceptionDtoOutcomeEnum valueOf(String name) =>
      _$tertiaryDecideExceptionDtoOutcomeEnumValueOf(name);
}
