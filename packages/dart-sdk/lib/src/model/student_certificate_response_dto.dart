//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/student_record_owner_response_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_certificate_response_dto.g.dart';

/// StudentCertificateResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [studentId]
/// * [certificateType]
/// * [title]
/// * [description]
/// * [issuedDate]
/// * [issuedBy]
/// * [validUntil]
/// * [certificateNumber]
/// * [certificateUrl]
/// * [verificationCode]
/// * [isVerified]
/// * [metadata]
/// * [createdAt]
/// * [updatedAt]
/// * [sourceVersionId] - Version a governed record in force was read from
/// * [sourceVersion]
/// * [students]
@BuiltValue()
abstract class StudentCertificateResponseDto
    implements
        Built<StudentCertificateResponseDto,
            StudentCertificateResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'certificate_type')
  String get certificateType;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'issued_date')
  DateTime get issuedDate;

  @BuiltValueField(wireName: r'issued_by')
  String? get issuedBy;

  @BuiltValueField(wireName: r'valid_until')
  DateTime? get validUntil;

  @BuiltValueField(wireName: r'certificate_number')
  String? get certificateNumber;

  @BuiltValueField(wireName: r'certificate_url')
  String? get certificateUrl;

  @BuiltValueField(wireName: r'verification_code')
  String? get verificationCode;

  @BuiltValueField(wireName: r'is_verified')
  bool? get isVerified;

  @BuiltValueField(wireName: r'metadata')
  BuiltMap<String, JsonObject?>? get metadata;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  /// Version a governed record in force was read from
  @BuiltValueField(wireName: r'source_version_id')
  String? get sourceVersionId;

  @BuiltValueField(wireName: r'source_version')
  int? get sourceVersion;

  @BuiltValueField(wireName: r'students')
  StudentRecordOwnerResponseDto get students;

  StudentCertificateResponseDto._();

  factory StudentCertificateResponseDto(
          [void updates(StudentCertificateResponseDtoBuilder b)]) =
      _$StudentCertificateResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentCertificateResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentCertificateResponseDto> get serializer =>
      _$StudentCertificateResponseDtoSerializer();
}

class _$StudentCertificateResponseDtoSerializer
    implements PrimitiveSerializer<StudentCertificateResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentCertificateResponseDto,
    _$StudentCertificateResponseDto
  ];

  @override
  final String wireName = r'StudentCertificateResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentCertificateResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'certificate_type';
    yield serializers.serialize(
      object.certificateType,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'issued_date';
    yield serializers.serialize(
      object.issuedDate,
      specifiedType: const FullType(DateTime),
    );
    yield r'issued_by';
    yield object.issuedBy == null
        ? null
        : serializers.serialize(
            object.issuedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'valid_until';
    yield object.validUntil == null
        ? null
        : serializers.serialize(
            object.validUntil,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'certificate_number';
    yield object.certificateNumber == null
        ? null
        : serializers.serialize(
            object.certificateNumber,
            specifiedType: const FullType.nullable(String),
          );
    yield r'certificate_url';
    yield object.certificateUrl == null
        ? null
        : serializers.serialize(
            object.certificateUrl,
            specifiedType: const FullType.nullable(String),
          );
    yield r'verification_code';
    yield object.verificationCode == null
        ? null
        : serializers.serialize(
            object.verificationCode,
            specifiedType: const FullType.nullable(String),
          );
    yield r'is_verified';
    yield object.isVerified == null
        ? null
        : serializers.serialize(
            object.isVerified,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'metadata';
    yield object.metadata == null
        ? null
        : serializers.serialize(
            object.metadata,
            specifiedType: const FullType.nullable(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    if (object.sourceVersionId != null) {
      yield r'source_version_id';
      yield serializers.serialize(
        object.sourceVersionId,
        specifiedType: const FullType(String),
      );
    }
    if (object.sourceVersion != null) {
      yield r'source_version';
      yield serializers.serialize(
        object.sourceVersion,
        specifiedType: const FullType(int),
      );
    }
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(StudentRecordOwnerResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentCertificateResponseDto object, {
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
    required StudentCertificateResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'certificate_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.certificateType = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'issued_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.issuedDate = valueDes;
          break;
        case r'issued_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.issuedBy = valueDes;
          break;
        case r'valid_until':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(DateTime),
          ) as DateTime?;
          if (valueDes == null) continue;
          result.validUntil = valueDes;
          break;
        case r'certificate_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.certificateNumber = valueDes;
          break;
        case r'certificate_url':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.certificateUrl = valueDes;
          break;
        case r'verification_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.verificationCode = valueDes;
          break;
        case r'is_verified':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(bool),
          ) as bool?;
          if (valueDes == null) continue;
          result.isVerified = valueDes;
          break;
        case r'metadata':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(
                BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
          ) as BuiltMap<String, JsonObject?>?;
          if (valueDes == null) continue;
          result.metadata.replace(valueDes);
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'source_version_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceVersionId = valueDes;
          break;
        case r'source_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.sourceVersion = valueDes;
          break;
        case r'students':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(StudentRecordOwnerResponseDto),
          ) as StudentRecordOwnerResponseDto;
          result.students.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentCertificateResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentCertificateResponseDtoBuilder();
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
