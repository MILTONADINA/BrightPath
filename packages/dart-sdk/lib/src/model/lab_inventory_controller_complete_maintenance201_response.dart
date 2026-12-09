//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/lab_maintenance_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lab_inventory_controller_complete_maintenance201_response.g.dart';

/// LabInventoryControllerCompleteMaintenance201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class LabInventoryControllerCompleteMaintenance201Response
    implements
        Built<
          LabInventoryControllerCompleteMaintenance201Response,
          LabInventoryControllerCompleteMaintenance201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  LabMaintenanceResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  LabInventoryControllerCompleteMaintenance201Response._();

  factory LabInventoryControllerCompleteMaintenance201Response([
    void updates(LabInventoryControllerCompleteMaintenance201ResponseBuilder b),
  ]) = _$LabInventoryControllerCompleteMaintenance201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    LabInventoryControllerCompleteMaintenance201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LabInventoryControllerCompleteMaintenance201Response>
  get serializer =>
      _$LabInventoryControllerCompleteMaintenance201ResponseSerializer();
}

class _$LabInventoryControllerCompleteMaintenance201ResponseSerializer
    implements
        PrimitiveSerializer<
          LabInventoryControllerCompleteMaintenance201Response
        > {
  @override
  final Iterable<Type> types = const [
    LabInventoryControllerCompleteMaintenance201Response,
    _$LabInventoryControllerCompleteMaintenance201Response,
  ];

  @override
  final String wireName =
      r'LabInventoryControllerCompleteMaintenance201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LabInventoryControllerCompleteMaintenance201Response object, {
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
      specifiedType: const FullType(LabMaintenanceResponseDto),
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
    LabInventoryControllerCompleteMaintenance201Response object, {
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
    required LabInventoryControllerCompleteMaintenance201ResponseBuilder result,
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
                    specifiedType: const FullType(LabMaintenanceResponseDto),
                  )
                  as LabMaintenanceResponseDto;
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
  LabInventoryControllerCompleteMaintenance201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        LabInventoryControllerCompleteMaintenance201ResponseBuilder();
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
