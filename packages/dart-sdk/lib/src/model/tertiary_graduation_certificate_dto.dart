//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tertiary_graduation_certificate_dto.g.dart';

/// TertiaryGraduationCertificateDto
///
/// Properties:
/// * [id]
/// * [awardId]
/// * [awardVersionNo]
/// * [contentSha256] - SHA-256 hex content address
/// * [issuerRef]
/// * [status] - Record lineage only; public validity is decided by verification
/// * [issuedAt]
/// * [supersedesId]
/// * [supersededById]
/// * [revokedAt]
/// * [revocationReason]
@BuiltValue()
abstract class TertiaryGraduationCertificateDto
    implements
        Built<
          TertiaryGraduationCertificateDto,
          TertiaryGraduationCertificateDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'award_id')
  String get awardId;

  @BuiltValueField(wireName: r'award_version_no')
  num get awardVersionNo;

  /// SHA-256 hex content address
  @BuiltValueField(wireName: r'content_sha256')
  String get contentSha256;

  @BuiltValueField(wireName: r'issuer_ref')
  String get issuerRef;

  /// Record lineage only; public validity is decided by verification
  @BuiltValueField(wireName: r'status')
  TertiaryGraduationCertificateDtoStatusEnum get status;
  // enum statusEnum {  ISSUED,  SUPERSEDED,  REVOKED,  };

  @BuiltValueField(wireName: r'issued_at')
  DateTime get issuedAt;

  @BuiltValueField(wireName: r'supersedes_id')
  String? get supersedesId;

  @BuiltValueField(wireName: r'superseded_by_id')
  String? get supersededById;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  @BuiltValueField(wireName: r'revocation_reason')
  String? get revocationReason;

  TertiaryGraduationCertificateDto._();

  factory TertiaryGraduationCertificateDto([
    void updates(TertiaryGraduationCertificateDtoBuilder b),
  ]) = _$TertiaryGraduationCertificateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TertiaryGraduationCertificateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TertiaryGraduationCertificateDto> get serializer =>
      _$TertiaryGraduationCertificateDtoSerializer();
}

class _$TertiaryGraduationCertificateDtoSerializer
    implements PrimitiveSerializer<TertiaryGraduationCertificateDto> {
  @override
  final Iterable<Type> types = const [
    TertiaryGraduationCertificateDto,
    _$TertiaryGraduationCertificateDto,
  ];

  @override
  final String wireName = r'TertiaryGraduationCertificateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TertiaryGraduationCertificateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'award_id';
    yield serializers.serialize(
      object.awardId,
      specifiedType: const FullType(String),
    );
    yield r'award_version_no';
    yield serializers.serialize(
      object.awardVersionNo,
      specifiedType: const FullType(num),
    );
    yield r'content_sha256';
    yield serializers.serialize(
      object.contentSha256,
      specifiedType: const FullType(String),
    );
    yield r'issuer_ref';
    yield serializers.serialize(
      object.issuerRef,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(TertiaryGraduationCertificateDtoStatusEnum),
    );
    yield r'issued_at';
    yield serializers.serialize(
      object.issuedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'supersedes_id';
    yield object.supersedesId == null
        ? null
        : serializers.serialize(
            object.supersedesId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'superseded_by_id';
    yield object.supersededById == null
        ? null
        : serializers.serialize(
            object.supersededById,
            specifiedType: const FullType.nullable(String),
          );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'revocation_reason';
    yield object.revocationReason == null
        ? null
        : serializers.serialize(
            object.revocationReason,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TertiaryGraduationCertificateDto object, {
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
    required TertiaryGraduationCertificateDtoBuilder result,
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
        case r'award_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.awardId = valueDes;
          break;
        case r'award_version_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.awardVersionNo = valueDes;
          break;
        case r'content_sha256':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentSha256 = valueDes;
          break;
        case r'issuer_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.issuerRef = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TertiaryGraduationCertificateDtoStatusEnum,
                    ),
                  )
                  as TertiaryGraduationCertificateDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'issued_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.issuedAt = valueDes;
          break;
        case r'supersedes_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesId = valueDes;
          break;
        case r'superseded_by_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersededById = valueDes;
          break;
        case r'revoked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        case r'revocation_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.revocationReason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TertiaryGraduationCertificateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TertiaryGraduationCertificateDtoBuilder();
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

class TertiaryGraduationCertificateDtoStatusEnum extends EnumClass {
  /// Record lineage only; public validity is decided by verification
  @BuiltValueEnumConst(wireName: r'ISSUED')
  static const TertiaryGraduationCertificateDtoStatusEnum ISSUED =
      _$tertiaryGraduationCertificateDtoStatusEnum_ISSUED;

  /// Record lineage only; public validity is decided by verification
  @BuiltValueEnumConst(wireName: r'SUPERSEDED')
  static const TertiaryGraduationCertificateDtoStatusEnum SUPERSEDED =
      _$tertiaryGraduationCertificateDtoStatusEnum_SUPERSEDED;

  /// Record lineage only; public validity is decided by verification
  @BuiltValueEnumConst(wireName: r'REVOKED')
  static const TertiaryGraduationCertificateDtoStatusEnum REVOKED =
      _$tertiaryGraduationCertificateDtoStatusEnum_REVOKED;

  static Serializer<TertiaryGraduationCertificateDtoStatusEnum>
  get serializer => _$tertiaryGraduationCertificateDtoStatusEnumSerializer;

  const TertiaryGraduationCertificateDtoStatusEnum._(String name) : super(name);

  static BuiltSet<TertiaryGraduationCertificateDtoStatusEnum> get values =>
      _$tertiaryGraduationCertificateDtoStatusEnumValues;
  static TertiaryGraduationCertificateDtoStatusEnum valueOf(String name) =>
      _$tertiaryGraduationCertificateDtoStatusEnumValueOf(name);
}
