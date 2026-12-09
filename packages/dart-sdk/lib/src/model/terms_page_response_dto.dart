//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/academic_cursor_page_meta_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'terms_page_response_dto.g.dart';

/// TermsPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class TermsPageResponseDto
    implements Built<TermsPageResponseDto, TermsPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<BuiltMap<String, JsonObject?>> get data;

  @BuiltValueField(wireName: r'meta')
  AcademicCursorPageMetaDto get meta;

  TermsPageResponseDto._();

  factory TermsPageResponseDto([void updates(TermsPageResponseDtoBuilder b)]) =
      _$TermsPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TermsPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TermsPageResponseDto> get serializer =>
      _$TermsPageResponseDtoSerializer();
}

class _$TermsPageResponseDtoSerializer
    implements PrimitiveSerializer<TermsPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    TermsPageResponseDto,
    _$TermsPageResponseDto,
  ];

  @override
  final String wireName = r'TermsPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TermsPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(BuiltMap, [FullType(String), FullType.nullable(JsonObject)]),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(AcademicCursorPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TermsPageResponseDto object, {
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
    required TermsPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(BuiltMap, [
                        FullType(String),
                        FullType.nullable(JsonObject),
                      ]),
                    ]),
                  )
                  as BuiltList<BuiltMap<String, JsonObject?>>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AcademicCursorPageMetaDto),
                  )
                  as AcademicCursorPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TermsPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TermsPageResponseDtoBuilder();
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
