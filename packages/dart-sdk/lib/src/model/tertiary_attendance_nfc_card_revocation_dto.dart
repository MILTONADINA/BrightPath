//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_nfc_card_revocation_dto.g.dart';

/// TertiaryAttendanceNfcCardRevocationDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same revocation
/// * [organizationId]
/// * [reason]
@BuiltValue()
abstract class TertiaryAttendanceNfcCardRevocationDto
    implements
        Built<
          TertiaryAttendanceNfcCardRevocationDto,
          TertiaryAttendanceNfcCardRevocationDtoBuilder
        > {
  /// Client intent; a replay returns the same revocation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'reason')
  TertiaryAttendanceNfcCardRevocationDtoReasonEnum get reason;
  // enum reasonEnum {  lost,  shared,  };

  TertiaryAttendanceNfcCardRevocationDto._();

  factory TertiaryAttendanceNfcCardRevocationDto([
    void updates(TertiaryAttendanceNfcCardRevocationDtoBuilder b),
  ]) = _$TertiaryAttendanceNfcCardRevocationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceNfcCardRevocationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceNfcCardRevocationDto> get serializer =>
      _$TertiaryAttendanceNfcCardRevocationDtoSerializer();
}

class _$TertiaryAttendanceNfcCardRevocationDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceNfcCardRevocationDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceNfcCardRevocationDto,
    _$TertiaryAttendanceNfcCardRevocationDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceNfcCardRevocationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceNfcCardRevocationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(
        TertiaryAttendanceNfcCardRevocationDtoReasonEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceNfcCardRevocationDto object, {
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
    required TertiaryAttendanceNfcCardRevocationDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceNfcCardRevocationDtoReasonEnum,
                    ),
                  )
                  as TertiaryAttendanceNfcCardRevocationDtoReasonEnum;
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
  TertiaryAttendanceNfcCardRevocationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceNfcCardRevocationDtoBuilder();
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

class TertiaryAttendanceNfcCardRevocationDtoReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lost')
  static const TertiaryAttendanceNfcCardRevocationDtoReasonEnum lost =
      _$tertiaryAttendanceNfcCardRevocationDtoReasonEnum_lost;
  @BuiltValueEnumConst(wireName: r'shared')
  static const TertiaryAttendanceNfcCardRevocationDtoReasonEnum shared =
      _$tertiaryAttendanceNfcCardRevocationDtoReasonEnum_shared;

  static Serializer<TertiaryAttendanceNfcCardRevocationDtoReasonEnum>
  get serializer =>
      _$tertiaryAttendanceNfcCardRevocationDtoReasonEnumSerializer;

  const TertiaryAttendanceNfcCardRevocationDtoReasonEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceNfcCardRevocationDtoReasonEnum>
  get values => _$tertiaryAttendanceNfcCardRevocationDtoReasonEnumValues;
  static TertiaryAttendanceNfcCardRevocationDtoReasonEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceNfcCardRevocationDtoReasonEnumValueOf(name);
}
