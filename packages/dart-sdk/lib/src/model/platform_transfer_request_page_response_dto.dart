//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/platform_transfer_request_page_meta_response_dto.dart';
import 'package:brightpath_api/src/model/platform_transfer_request_row_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_transfer_request_page_response_dto.g.dart';

/// PlatformTransferRequestPageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class PlatformTransferRequestPageResponseDto
    implements
        Built<
          PlatformTransferRequestPageResponseDto,
          PlatformTransferRequestPageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<PlatformTransferRequestRowResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  PlatformTransferRequestPageMetaResponseDto get meta;

  PlatformTransferRequestPageResponseDto._();

  factory PlatformTransferRequestPageResponseDto([
    void updates(PlatformTransferRequestPageResponseDtoBuilder b),
  ]) = _$PlatformTransferRequestPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformTransferRequestPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformTransferRequestPageResponseDto> get serializer =>
      _$PlatformTransferRequestPageResponseDtoSerializer();
}

class _$PlatformTransferRequestPageResponseDtoSerializer
    implements PrimitiveSerializer<PlatformTransferRequestPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformTransferRequestPageResponseDto,
    _$PlatformTransferRequestPageResponseDto,
  ];

  @override
  final String wireName = r'PlatformTransferRequestPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformTransferRequestPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformTransferRequestRowResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(PlatformTransferRequestPageMetaResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformTransferRequestPageResponseDto object, {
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
    required PlatformTransferRequestPageResponseDtoBuilder result,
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
                      FullType(PlatformTransferRequestRowResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformTransferRequestRowResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlatformTransferRequestPageMetaResponseDto,
                    ),
                  )
                  as PlatformTransferRequestPageMetaResponseDto;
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
  PlatformTransferRequestPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformTransferRequestPageResponseDtoBuilder();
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
