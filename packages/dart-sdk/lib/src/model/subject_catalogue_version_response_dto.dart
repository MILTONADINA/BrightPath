//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'subject_catalogue_version_response_dto.g.dart';

/// SubjectCatalogueVersionResponseDto
///
/// Properties:
/// * [id]
/// * [subjectCode]
/// * [isCore]
/// * [version]
@BuiltValue()
abstract class SubjectCatalogueVersionResponseDto
    implements
        Built<SubjectCatalogueVersionResponseDto,
            SubjectCatalogueVersionResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'subject_code')
  String get subjectCode;

  @BuiltValueField(wireName: r'is_core')
  bool get isCore;

  @BuiltValueField(wireName: r'version')
  num get version;

  SubjectCatalogueVersionResponseDto._();

  factory SubjectCatalogueVersionResponseDto(
          [void updates(SubjectCatalogueVersionResponseDtoBuilder b)]) =
      _$SubjectCatalogueVersionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SubjectCatalogueVersionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SubjectCatalogueVersionResponseDto> get serializer =>
      _$SubjectCatalogueVersionResponseDtoSerializer();
}

class _$SubjectCatalogueVersionResponseDtoSerializer
    implements PrimitiveSerializer<SubjectCatalogueVersionResponseDto> {
  @override
  final Iterable<Type> types = const [
    SubjectCatalogueVersionResponseDto,
    _$SubjectCatalogueVersionResponseDto
  ];

  @override
  final String wireName = r'SubjectCatalogueVersionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SubjectCatalogueVersionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'subject_code';
    yield serializers.serialize(
      object.subjectCode,
      specifiedType: const FullType(String),
    );
    yield r'is_core';
    yield serializers.serialize(
      object.isCore,
      specifiedType: const FullType(bool),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SubjectCatalogueVersionResponseDto object, {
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
    required SubjectCatalogueVersionResponseDtoBuilder result,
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
        case r'subject_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectCode = valueDes;
          break;
        case r'is_core':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isCore = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SubjectCatalogueVersionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SubjectCatalogueVersionResponseDtoBuilder();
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
