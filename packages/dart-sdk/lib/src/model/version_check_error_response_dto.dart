//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/version_check_error_meta_dto.dart';
import 'package:brightpath_api/src/model/version_check_error_detail_dto.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'version_check_error_response_dto.g.dart';

/// VersionCheckErrorResponseDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [error]
/// * [meta]
@BuiltValue()
abstract class VersionCheckErrorResponseDto
    implements
        Built<
          VersionCheckErrorResponseDto,
          VersionCheckErrorResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  JsonObject? get data;

  @BuiltValueField(wireName: r'error')
  VersionCheckErrorDetailDto get error;

  @BuiltValueField(wireName: r'meta')
  VersionCheckErrorMetaDto get meta;

  VersionCheckErrorResponseDto._();

  factory VersionCheckErrorResponseDto([
    void updates(VersionCheckErrorResponseDtoBuilder b),
  ]) = _$VersionCheckErrorResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(VersionCheckErrorResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<VersionCheckErrorResponseDto> get serializer =>
      _$VersionCheckErrorResponseDtoSerializer();
}

class _$VersionCheckErrorResponseDtoSerializer
    implements PrimitiveSerializer<VersionCheckErrorResponseDto> {
  @override
  final Iterable<Type> types = const [
    VersionCheckErrorResponseDto,
    _$VersionCheckErrorResponseDto,
  ];

  @override
  final String wireName = r'VersionCheckErrorResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    VersionCheckErrorResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield object.data == null
        ? null
        : serializers.serialize(
            object.data,
            specifiedType: const FullType.nullable(JsonObject),
          );
    yield r'error';
    yield serializers.serialize(
      object.error,
      specifiedType: const FullType(VersionCheckErrorDetailDto),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(VersionCheckErrorMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    VersionCheckErrorResponseDto object, {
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
    required VersionCheckErrorResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(JsonObject),
                  )
                  as JsonObject?;
          if (valueDes == null) continue;
          result.data = valueDes;
          break;
        case r'error':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(VersionCheckErrorDetailDto),
                  )
                  as VersionCheckErrorDetailDto;
          result.error.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(VersionCheckErrorMetaDto),
                  )
                  as VersionCheckErrorMetaDto;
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
  VersionCheckErrorResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = VersionCheckErrorResponseDtoBuilder();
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
