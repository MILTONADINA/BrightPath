//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_attendance_nfc_card_revocation_view_dto.g.dart';

/// TertiaryAttendanceNfcCardRevocationViewDto
///
/// Properties:
/// * [cardId]
/// * [revoked]
/// * [shared] - Card flagged as shared; its signals stay quarantined until corrected
/// * [reason]
/// * [evidenceRetained] - Prior evidence is retained, never deleted
@BuiltValue()
abstract class TertiaryAttendanceNfcCardRevocationViewDto
    implements
        Built<
          TertiaryAttendanceNfcCardRevocationViewDto,
          TertiaryAttendanceNfcCardRevocationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'card_id')
  String get cardId;

  @BuiltValueField(wireName: r'revoked')
  bool get revoked;

  /// Card flagged as shared; its signals stay quarantined until corrected
  @BuiltValueField(wireName: r'shared')
  bool get shared;

  @BuiltValueField(wireName: r'reason')
  TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum get reason;
  // enum reasonEnum {  lost,  shared,  };

  /// Prior evidence is retained, never deleted
  @BuiltValueField(wireName: r'evidence_retained')
  bool get evidenceRetained;

  TertiaryAttendanceNfcCardRevocationViewDto._();

  factory TertiaryAttendanceNfcCardRevocationViewDto([
    void updates(TertiaryAttendanceNfcCardRevocationViewDtoBuilder b),
  ]) = _$TertiaryAttendanceNfcCardRevocationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryAttendanceNfcCardRevocationViewDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryAttendanceNfcCardRevocationViewDto>
  get serializer => _$TertiaryAttendanceNfcCardRevocationViewDtoSerializer();
}

class _$TertiaryAttendanceNfcCardRevocationViewDtoSerializer
    implements PrimitiveSerializer<TertiaryAttendanceNfcCardRevocationViewDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryAttendanceNfcCardRevocationViewDto,
    _$TertiaryAttendanceNfcCardRevocationViewDto,
  ];

  @override
  final String wireName = r'TertiaryAttendanceNfcCardRevocationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryAttendanceNfcCardRevocationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'card_id';
    yield serializers.serialize(
      object.cardId,
      specifiedType: const FullType(String),
    );
    yield r'revoked';
    yield serializers.serialize(
      object.revoked,
      specifiedType: const FullType(bool),
    );
    yield r'shared';
    yield serializers.serialize(
      object.shared,
      specifiedType: const FullType(bool),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(
        TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum,
      ),
    );
    yield r'evidence_retained';
    yield serializers.serialize(
      object.evidenceRetained,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryAttendanceNfcCardRevocationViewDto object, {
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
    required TertiaryAttendanceNfcCardRevocationViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'card_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cardId = valueDes;
          break;
        case r'revoked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.revoked = valueDes;
          break;
        case r'shared':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.shared = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum,
                    ),
                  )
                  as TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum;
          result.reason = valueDes;
          break;
        case r'evidence_retained':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.evidenceRetained = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryAttendanceNfcCardRevocationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryAttendanceNfcCardRevocationViewDtoBuilder();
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

class TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'lost')
  static const TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum lost =
      _$tertiaryAttendanceNfcCardRevocationViewDtoReasonEnum_lost;
  @BuiltValueEnumConst(wireName: r'shared')
  static const TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum shared =
      _$tertiaryAttendanceNfcCardRevocationViewDtoReasonEnum_shared;

  static Serializer<TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum>
  get serializer =>
      _$tertiaryAttendanceNfcCardRevocationViewDtoReasonEnumSerializer;

  const TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum._(String name)
    : super(name);

  static BuiltSet<TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum>
  get values => _$tertiaryAttendanceNfcCardRevocationViewDtoReasonEnumValues;
  static TertiaryAttendanceNfcCardRevocationViewDtoReasonEnum valueOf(
    String name,
  ) => _$tertiaryAttendanceNfcCardRevocationViewDtoReasonEnumValueOf(name);
}
