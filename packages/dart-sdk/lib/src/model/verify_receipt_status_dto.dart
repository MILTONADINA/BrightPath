//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'verify_receipt_status_dto.g.dart';

/// VerifyReceiptStatusDto
///
/// Properties:
/// * [status] - New verification status
/// * [notes] - Verification notes
/// * [verifiedBy] - Verifier user id (audit only)
@BuiltValue()
abstract class VerifyReceiptStatusDto
    implements Built<VerifyReceiptStatusDto, VerifyReceiptStatusDtoBuilder> {
  /// New verification status
  @BuiltValueField(wireName: r'status')
  VerifyReceiptStatusDtoStatusEnum get status;
  // enum statusEnum {  verified,  pending,  completed,  failed,  rejected,  flagged,  };

  /// Verification notes
  @BuiltValueField(wireName: r'notes')
  String? get notes;

  /// Verifier user id (audit only)
  @BuiltValueField(wireName: r'verifiedBy')
  String? get verifiedBy;

  VerifyReceiptStatusDto._();

  factory VerifyReceiptStatusDto([
    void updates(VerifyReceiptStatusDtoBuilder b),
  ]) = _$VerifyReceiptStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VerifyReceiptStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VerifyReceiptStatusDto> get serializer =>
      _$VerifyReceiptStatusDtoSerializer();
}

class _$VerifyReceiptStatusDtoSerializer
    implements PrimitiveSerializer<VerifyReceiptStatusDto> {
  @override
  final Iterable<Type> types = const [
    VerifyReceiptStatusDto,
    _$VerifyReceiptStatusDto,
  ];

  @override
  final String wireName = r'VerifyReceiptStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VerifyReceiptStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(VerifyReceiptStatusDtoStatusEnum),
    );
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
    if (object.verifiedBy != null) {
      yield r'verifiedBy';
      yield serializers.serialize(
        object.verifiedBy,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    VerifyReceiptStatusDto object, {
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
    required VerifyReceiptStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      VerifyReceiptStatusDtoStatusEnum,
                    ),
                  )
                  as VerifyReceiptStatusDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        case r'verifiedBy':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.verifiedBy = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  VerifyReceiptStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VerifyReceiptStatusDtoBuilder();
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

class VerifyReceiptStatusDtoStatusEnum extends EnumClass {
  /// New verification status
  @BuiltValueEnumConst(wireName: r'verified')
  static const VerifyReceiptStatusDtoStatusEnum verified =
      _$verifyReceiptStatusDtoStatusEnum_verified;

  /// New verification status
  @BuiltValueEnumConst(wireName: r'pending')
  static const VerifyReceiptStatusDtoStatusEnum pending =
      _$verifyReceiptStatusDtoStatusEnum_pending;

  /// New verification status
  @BuiltValueEnumConst(wireName: r'completed')
  static const VerifyReceiptStatusDtoStatusEnum completed =
      _$verifyReceiptStatusDtoStatusEnum_completed;

  /// New verification status
  @BuiltValueEnumConst(wireName: r'failed')
  static const VerifyReceiptStatusDtoStatusEnum failed =
      _$verifyReceiptStatusDtoStatusEnum_failed;

  /// New verification status
  @BuiltValueEnumConst(wireName: r'rejected')
  static const VerifyReceiptStatusDtoStatusEnum rejected =
      _$verifyReceiptStatusDtoStatusEnum_rejected;

  /// New verification status
  @BuiltValueEnumConst(wireName: r'flagged')
  static const VerifyReceiptStatusDtoStatusEnum flagged =
      _$verifyReceiptStatusDtoStatusEnum_flagged;

  static Serializer<VerifyReceiptStatusDtoStatusEnum> get serializer =>
      _$verifyReceiptStatusDtoStatusEnumSerializer;

  const VerifyReceiptStatusDtoStatusEnum._(String name) : super(name);

  static BuiltSet<VerifyReceiptStatusDtoStatusEnum> get values =>
      _$verifyReceiptStatusDtoStatusEnumValues;
  static VerifyReceiptStatusDtoStatusEnum valueOf(String name) =>
      _$verifyReceiptStatusDtoStatusEnumValueOf(name);
}
