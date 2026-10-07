//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/release_discovery_meta_dto.dart';
import 'package:brightpath_api/src/model/release_discovery_data_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'release_discovery_response_dto.g.dart';

/// ReleaseDiscoveryResponseDto
///
/// Properties:
/// * [success]
/// * [data]
/// * [meta]
@BuiltValue()
abstract class ReleaseDiscoveryResponseDto
    implements
        Built<ReleaseDiscoveryResponseDto, ReleaseDiscoveryResponseDtoBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ReleaseDiscoveryDataDto get data;

  @BuiltValueField(wireName: r'meta')
  ReleaseDiscoveryMetaDto get meta;

  ReleaseDiscoveryResponseDto._();

  factory ReleaseDiscoveryResponseDto([
    void updates(ReleaseDiscoveryResponseDtoBuilder b),
  ]) = _$ReleaseDiscoveryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReleaseDiscoveryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReleaseDiscoveryResponseDto> get serializer =>
      _$ReleaseDiscoveryResponseDtoSerializer();
}

class _$ReleaseDiscoveryResponseDtoSerializer
    implements PrimitiveSerializer<ReleaseDiscoveryResponseDto> {
  @override
  final Iterable<Type> types = const [
    ReleaseDiscoveryResponseDto,
    _$ReleaseDiscoveryResponseDto,
  ];

  @override
  final String wireName = r'ReleaseDiscoveryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReleaseDiscoveryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(ReleaseDiscoveryDataDto),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(ReleaseDiscoveryMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReleaseDiscoveryResponseDto object, {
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
    required ReleaseDiscoveryResponseDtoBuilder result,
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
                    specifiedType: const FullType(ReleaseDiscoveryDataDto),
                  )
                  as ReleaseDiscoveryDataDto;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(ReleaseDiscoveryMetaDto),
                  )
                  as ReleaseDiscoveryMetaDto;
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
  ReleaseDiscoveryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReleaseDiscoveryResponseDtoBuilder();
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
