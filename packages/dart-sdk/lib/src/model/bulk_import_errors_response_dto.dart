//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bulk_import_errors_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/bulk_import_job_error_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'bulk_import_errors_response_dto.g.dart';

/// BulkImportErrorsResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class BulkImportErrorsResponseDto
    implements
        Built<BulkImportErrorsResponseDto, BulkImportErrorsResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<BulkImportJobErrorResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  BulkImportErrorsMetaDto get meta;

  BulkImportErrorsResponseDto._();

  factory BulkImportErrorsResponseDto([
    void updates(BulkImportErrorsResponseDtoBuilder b),
  ]) = _$BulkImportErrorsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BulkImportErrorsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BulkImportErrorsResponseDto> get serializer =>
      _$BulkImportErrorsResponseDtoSerializer();
}

class _$BulkImportErrorsResponseDtoSerializer
    implements PrimitiveSerializer<BulkImportErrorsResponseDto> {
  @override
  final Iterable<Type> types = const [
    BulkImportErrorsResponseDto,
    _$BulkImportErrorsResponseDto,
  ];

  @override
  final String wireName = r'BulkImportErrorsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BulkImportErrorsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(BulkImportJobErrorResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(BulkImportErrorsMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BulkImportErrorsResponseDto object, {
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
    required BulkImportErrorsResponseDtoBuilder result,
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
                      FullType(BulkImportJobErrorResponseDto),
                    ]),
                  )
                  as BuiltList<BulkImportJobErrorResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BulkImportErrorsMetaDto),
                  )
                  as BulkImportErrorsMetaDto;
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
  BulkImportErrorsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BulkImportErrorsResponseDtoBuilder();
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
