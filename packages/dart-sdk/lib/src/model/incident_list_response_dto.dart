//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/incident_list_item_dto.dart';
import 'package:brightpath_api/src/model/incident_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'incident_list_response_dto.g.dart';

/// IncidentListResponseDto
///
/// Properties:
/// * [data] - Minimum fields; no incident text
/// * [meta]
@BuiltValue()
abstract class IncidentListResponseDto
    implements Built<IncidentListResponseDto, IncidentListResponseDtoBuilder> {
  /// Minimum fields; no incident text
  @BuiltValueField(wireName: r'data')
  BuiltList<IncidentListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  IncidentListMetaDto get meta;

  IncidentListResponseDto._();

  factory IncidentListResponseDto([
    void updates(IncidentListResponseDtoBuilder b),
  ]) = _$IncidentListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IncidentListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IncidentListResponseDto> get serializer =>
      _$IncidentListResponseDtoSerializer();
}

class _$IncidentListResponseDtoSerializer
    implements PrimitiveSerializer<IncidentListResponseDto> {
  @override
  final Iterable<Type> types = const [
    IncidentListResponseDto,
    _$IncidentListResponseDto,
  ];

  @override
  final String wireName = r'IncidentListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IncidentListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(IncidentListItemDto)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(IncidentListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IncidentListResponseDto object, {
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
    required IncidentListResponseDtoBuilder result,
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
                      FullType(IncidentListItemDto),
                    ]),
                  )
                  as BuiltList<IncidentListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(IncidentListMetaDto),
                  )
                  as IncidentListMetaDto;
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
  IncidentListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IncidentListResponseDtoBuilder();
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
