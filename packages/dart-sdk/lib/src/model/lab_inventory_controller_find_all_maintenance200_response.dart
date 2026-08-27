//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/lab_maintenance_page_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lab_inventory_controller_find_all_maintenance200_response.g.dart';

/// LabInventoryControllerFindAllMaintenance200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LabInventoryControllerFindAllMaintenance200Response
    implements
        Built<
          LabInventoryControllerFindAllMaintenance200Response,
          LabInventoryControllerFindAllMaintenance200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LabMaintenancePageResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LabInventoryControllerFindAllMaintenance200Response._();

  factory LabInventoryControllerFindAllMaintenance200Response([
    void updates(LabInventoryControllerFindAllMaintenance200ResponseBuilder b),
  ]) = _$LabInventoryControllerFindAllMaintenance200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LabInventoryControllerFindAllMaintenance200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LabInventoryControllerFindAllMaintenance200Response>
  get serializer =>
      _$LabInventoryControllerFindAllMaintenance200ResponseSerializer();
}

class _$LabInventoryControllerFindAllMaintenance200ResponseSerializer
    implements
        PrimitiveSerializer<
          LabInventoryControllerFindAllMaintenance200Response
        > {
  @override
  final Iterable<Type> types = const [
    LabInventoryControllerFindAllMaintenance200Response,
    _$LabInventoryControllerFindAllMaintenance200Response,
  ];

  @override
  final String wireName =
      r'LabInventoryControllerFindAllMaintenance200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LabInventoryControllerFindAllMaintenance200Response object, {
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
      specifiedType: const FullType(LabMaintenancePageResponseDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    LabInventoryControllerFindAllMaintenance200Response object, {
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
    required LabInventoryControllerFindAllMaintenance200ResponseBuilder result,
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
                    specifiedType: const FullType(
                      LabMaintenancePageResponseDto,
                    ),
                  )
                  as LabMaintenancePageResponseDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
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
  LabInventoryControllerFindAllMaintenance200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LabInventoryControllerFindAllMaintenance200ResponseBuilder();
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
