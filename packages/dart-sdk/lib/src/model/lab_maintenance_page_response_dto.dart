//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lab_maintenance_list_item_response_dto.dart';
import 'package:brightpath_api/src/model/lab_maintenance_page_meta_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lab_maintenance_page_response_dto.g.dart';

/// LabMaintenancePageResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class LabMaintenancePageResponseDto
    implements
        Built<
          LabMaintenancePageResponseDto,
          LabMaintenancePageResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<LabMaintenanceListItemResponseDto> get data;

  @BuiltValueField(wireName: r'meta')
  LabMaintenancePageMetaResponseDto get meta;

  LabMaintenancePageResponseDto._();

  factory LabMaintenancePageResponseDto([
    void updates(LabMaintenancePageResponseDtoBuilder b),
  ]) = _$LabMaintenancePageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LabMaintenancePageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LabMaintenancePageResponseDto> get serializer =>
      _$LabMaintenancePageResponseDtoSerializer();
}

class _$LabMaintenancePageResponseDtoSerializer
    implements PrimitiveSerializer<LabMaintenancePageResponseDto> {
  @override
  final Iterable<Type> types = const [
    LabMaintenancePageResponseDto,
    _$LabMaintenancePageResponseDto,
  ];

  @override
  final String wireName = r'LabMaintenancePageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LabMaintenancePageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(LabMaintenanceListItemResponseDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(LabMaintenancePageMetaResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LabMaintenancePageResponseDto object, {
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
    required LabMaintenancePageResponseDtoBuilder result,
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
                      FullType(LabMaintenanceListItemResponseDto),
                    ]),
                  )
                  as BuiltList<LabMaintenanceListItemResponseDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      LabMaintenancePageMetaResponseDto,
                    ),
                  )
                  as LabMaintenancePageMetaResponseDto;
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
  LabMaintenancePageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LabMaintenancePageResponseDtoBuilder();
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
