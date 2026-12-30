//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'certificate_content_dto.g.dart';

/// CertificateContentDto
///
/// Properties:
/// * [certificateType]
/// * [title]
/// * [description]
/// * [validUntil]
/// * [certificateNumber] - The number the school gives; none is generated
@BuiltValue()
abstract class CertificateContentDto
    implements Built<CertificateContentDto, CertificateContentDtoBuilder> {
  @BuiltValueField(wireName: r'certificate_type')
  String get certificateType;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'valid_until')
  Date? get validUntil;

  /// The number the school gives; none is generated
  @BuiltValueField(wireName: r'certificate_number')
  String? get certificateNumber;

  CertificateContentDto._();

  factory CertificateContentDto(
      [void updates(CertificateContentDtoBuilder b)]) = _$CertificateContentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CertificateContentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CertificateContentDto> get serializer =>
      _$CertificateContentDtoSerializer();
}

class _$CertificateContentDtoSerializer
    implements PrimitiveSerializer<CertificateContentDto> {
  @override
  final Iterable<Type> types = const [
    CertificateContentDto,
    _$CertificateContentDto
  ];

  @override
  final String wireName = r'CertificateContentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CertificateContentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.validUntil != null) {
      yield r'valid_until';
      yield serializers.serialize(
        object.validUntil,
        specifiedType: const FullType(Date),
      );
    }
    if (object.certificateNumber != null) {
      yield r'certificate_number';
      yield serializers.serialize(
        object.certificateNumber,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CertificateContentDto object, {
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
    required CertificateContentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'valid_until':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(Date),
          ) as Date;
          result.validUntil = valueDes;
          break;
        case r'certificate_number':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.certificateNumber = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CertificateContentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CertificateContentDtoBuilder();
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
