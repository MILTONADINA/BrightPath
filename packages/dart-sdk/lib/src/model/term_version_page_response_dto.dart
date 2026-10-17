//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:brightpath_api/src/model/term_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'term_version_page_response_dto.g.dart';

/// TermVersionPageResponseDto
///
/// Properties:
/// * [data]
/// * [nextAfterVersion] - Pass as after_version for the next (older) page; null at the end
@BuiltValue()
abstract class TermVersionPageResponseDto
    implements
        Built<TermVersionPageResponseDto, TermVersionPageResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<TermVersionResponseDto> get data;

  /// Pass as after_version for the next (older) page; null at the end
  @BuiltValueField(wireName: r'next_after_version')
  JsonObject? get nextAfterVersion;

  TermVersionPageResponseDto._();

  factory TermVersionPageResponseDto([
    void updates(TermVersionPageResponseDtoBuilder b),
  ]) = _$TermVersionPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TermVersionPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TermVersionPageResponseDto> get serializer =>
      _$TermVersionPageResponseDtoSerializer();
}

class _$TermVersionPageResponseDtoSerializer
    implements PrimitiveSerializer<TermVersionPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    TermVersionPageResponseDto,
    _$TermVersionPageResponseDto,
  ];

  @override
  final String wireName = r'TermVersionPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TermVersionPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TermVersionResponseDto),
      ]),
    );
    yield r'next_after_version';
    yield object.nextAfterVersion == null
        ? null
        : serializers.serialize(
            object.nextAfterVersion,
            specifiedType: const FullType.nullable(JsonObject),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TermVersionPageResponseDto object, {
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
    required TermVersionPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(TermVersionResponseDto),
            ]),
          ) as BuiltList<TermVersionResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'next_after_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(JsonObject),
          ) as JsonObject?;
          if (valueDes == null) continue;
          result.nextAfterVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TermVersionPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TermVersionPageResponseDtoBuilder();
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
