//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/asset_journey_fault_report_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_maintenance_controller_report_fault201_response.g.dart';

/// AssetJourneyMaintenanceControllerReportFault201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyMaintenanceControllerReportFault201Response
    implements
        Built<
          AssetJourneyMaintenanceControllerReportFault201Response,
          AssetJourneyMaintenanceControllerReportFault201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssetJourneyFaultReportDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssetJourneyMaintenanceControllerReportFault201Response._();

  factory AssetJourneyMaintenanceControllerReportFault201Response([
    void updates(
      AssetJourneyMaintenanceControllerReportFault201ResponseBuilder b,
    ),
  ]) = _$AssetJourneyMaintenanceControllerReportFault201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AssetJourneyMaintenanceControllerReportFault201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyMaintenanceControllerReportFault201Response>
  get serializer =>
      _$AssetJourneyMaintenanceControllerReportFault201ResponseSerializer();
}

class _$AssetJourneyMaintenanceControllerReportFault201ResponseSerializer
    implements
        PrimitiveSerializer<
          AssetJourneyMaintenanceControllerReportFault201Response
        > {
  @override
  final Iterable<Type> types = const [
    AssetJourneyMaintenanceControllerReportFault201Response,
    _$AssetJourneyMaintenanceControllerReportFault201Response,
  ];

  @override
  final String wireName =
      r'AssetJourneyMaintenanceControllerReportFault201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyMaintenanceControllerReportFault201Response object, {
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
      specifiedType: const FullType(AssetJourneyFaultReportDto),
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
    AssetJourneyMaintenanceControllerReportFault201Response object, {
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
    required AssetJourneyMaintenanceControllerReportFault201ResponseBuilder
    result,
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
                    specifiedType: const FullType(AssetJourneyFaultReportDto),
                  )
                  as AssetJourneyFaultReportDto;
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
  AssetJourneyMaintenanceControllerReportFault201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AssetJourneyMaintenanceControllerReportFault201ResponseBuilder();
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
