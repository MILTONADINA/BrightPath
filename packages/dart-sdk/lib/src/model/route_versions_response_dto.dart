//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/route_draft_dto.dart';
import 'package:brightpath_api/src/model/route_publication_dto.dart';
import 'package:brightpath_api/src/model/route_versions_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'route_versions_response_dto.g.dart';

/// RouteVersionsResponseDto
///
/// Properties:
/// * [data] - Newest first
/// * [meta]
/// * [draft] - The current unpublished stops, minimum projection
@BuiltValue()
abstract class RouteVersionsResponseDto
    implements
        Built<RouteVersionsResponseDto, RouteVersionsResponseDtoBuilder> {
  /// Newest first
  @BuiltValueField(wireName: r'data')
  BuiltList<RoutePublicationDto> get data;

  @BuiltValueField(wireName: r'meta')
  RouteVersionsMetaDto get meta;

  /// The current unpublished stops, minimum projection
  @BuiltValueField(wireName: r'draft')
  RouteDraftDto get draft;

  RouteVersionsResponseDto._();

  factory RouteVersionsResponseDto([
    void updates(RouteVersionsResponseDtoBuilder b),
  ]) = _$RouteVersionsResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RouteVersionsResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RouteVersionsResponseDto> get serializer =>
      _$RouteVersionsResponseDtoSerializer();
}

class _$RouteVersionsResponseDtoSerializer
    implements PrimitiveSerializer<RouteVersionsResponseDto> {
  @override
  final Iterable<Type> types = const [
    RouteVersionsResponseDto,
    _$RouteVersionsResponseDto,
  ];

  @override
  final String wireName = r'RouteVersionsResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RouteVersionsResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(RoutePublicationDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(RouteVersionsMetaDto),
    );
    yield r'draft';
    yield serializers.serialize(
      object.draft,
      specifiedType: const FullType(RouteDraftDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RouteVersionsResponseDto object, {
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
    required RouteVersionsResponseDtoBuilder result,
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
                      FullType(RoutePublicationDto),
                    ]),
                  )
                  as BuiltList<RoutePublicationDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RouteVersionsMetaDto),
                  )
                  as RouteVersionsMetaDto;
          result.meta.replace(valueDes);
          break;
        case r'draft':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RouteDraftDto),
                  )
                  as RouteDraftDto;
          result.draft.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RouteVersionsResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RouteVersionsResponseDtoBuilder();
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
