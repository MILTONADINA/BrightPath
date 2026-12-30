//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/certificate_content_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'certificate_draft_dto.g.dart';

/// CertificateDraftDto
///
/// Properties:
/// * [intentId] - Applies the write once
/// * [studentId]
/// * [recordId] - Set to supersede an existing record
/// * [baseVersion]
/// * [action]
/// * [reason]
/// * [certificate]
@BuiltValue()
abstract class CertificateDraftDto
    implements Built<CertificateDraftDto, CertificateDraftDtoBuilder> {
  /// Applies the write once
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  /// Set to supersede an existing record
  @BuiltValueField(wireName: r'record_id')
  String? get recordId;

  @BuiltValueField(wireName: r'base_version')
  int? get baseVersion;

  @BuiltValueField(wireName: r'action')
  CertificateDraftDtoActionEnum? get action;
  // enum actionEnum {  SET,  REVOKE,  };

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'certificate')
  CertificateContentDto? get certificate;

  CertificateDraftDto._();

  factory CertificateDraftDto([void updates(CertificateDraftDtoBuilder b)]) =
      _$CertificateDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CertificateDraftDtoBuilder b) =>
      b..action = CertificateDraftDtoActionEnum.valueOf('SET');

  @BuiltValueSerializer(custom: true)
  static Serializer<CertificateDraftDto> get serializer =>
      _$CertificateDraftDtoSerializer();
}

class _$CertificateDraftDtoSerializer
    implements PrimitiveSerializer<CertificateDraftDto> {
  @override
  final Iterable<Type> types = const [
    CertificateDraftDto,
    _$CertificateDraftDto
  ];

  @override
  final String wireName = r'CertificateDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CertificateDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    if (object.recordId != null) {
      yield r'record_id';
      yield serializers.serialize(
        object.recordId,
        specifiedType: const FullType(String),
      );
    }
    if (object.baseVersion != null) {
      yield r'base_version';
      yield serializers.serialize(
        object.baseVersion,
        specifiedType: const FullType(int),
      );
    }
    if (object.action != null) {
      yield r'action';
      yield serializers.serialize(
        object.action,
        specifiedType: const FullType(CertificateDraftDtoActionEnum),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.certificate != null) {
      yield r'certificate';
      yield serializers.serialize(
        object.certificate,
        specifiedType: const FullType(CertificateContentDto),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CertificateDraftDto object, {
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
    required CertificateDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'record_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recordId = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.baseVersion = valueDes;
          break;
        case r'action':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CertificateDraftDtoActionEnum),
          ) as CertificateDraftDtoActionEnum;
          result.action = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'certificate':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(CertificateContentDto),
          ) as CertificateContentDto;
          result.certificate.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CertificateDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CertificateDraftDtoBuilder();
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

class CertificateDraftDtoActionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SET')
  static const CertificateDraftDtoActionEnum SET =
      _$certificateDraftDtoActionEnum_SET;
  @BuiltValueEnumConst(wireName: r'REVOKE')
  static const CertificateDraftDtoActionEnum REVOKE =
      _$certificateDraftDtoActionEnum_REVOKE;

  static Serializer<CertificateDraftDtoActionEnum> get serializer =>
      _$certificateDraftDtoActionEnumSerializer;

  const CertificateDraftDtoActionEnum._(String name) : super(name);

  static BuiltSet<CertificateDraftDtoActionEnum> get values =>
      _$certificateDraftDtoActionEnumValues;
  static CertificateDraftDtoActionEnum valueOf(String name) =>
      _$certificateDraftDtoActionEnumValueOf(name);
}
