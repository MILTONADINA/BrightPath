//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/asset_journey_acceptance_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_maintenance_controller_accept201_response.g.dart';

/// AssetJourneyMaintenanceControllerAccept201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyMaintenanceControllerAccept201Response
    implements
        Built<
          AssetJourneyMaintenanceControllerAccept201Response,
          AssetJourneyMaintenanceControllerAccept201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssetJourneyAcceptanceRowDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssetJourneyMaintenanceControllerAccept201Response._();

  factory AssetJourneyMaintenanceControllerAccept201Response([
    void updates(AssetJourneyMaintenanceControllerAccept201ResponseBuilder b),
  ]) = _$AssetJourneyMaintenanceControllerAccept201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AssetJourneyMaintenanceControllerAccept201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyMaintenanceControllerAccept201Response>
  get serializer =>
      _$AssetJourneyMaintenanceControllerAccept201ResponseSerializer();
}

class _$AssetJourneyMaintenanceControllerAccept201ResponseSerializer
    implements
        PrimitiveSerializer<
          AssetJourneyMaintenanceControllerAccept201Response
        > {
  @override
  final Iterable<Type> types = const [
    AssetJourneyMaintenanceControllerAccept201Response,
    _$AssetJourneyMaintenanceControllerAccept201Response,
  ];

  @override
  final String wireName = r'AssetJourneyMaintenanceControllerAccept201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyMaintenanceControllerAccept201Response object, {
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
      specifiedType: const FullType(AssetJourneyAcceptanceRowDto),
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
    AssetJourneyMaintenanceControllerAccept201Response object, {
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
    required AssetJourneyMaintenanceControllerAccept201ResponseBuilder result,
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
                    specifiedType: const FullType(AssetJourneyAcceptanceRowDto),
                  )
                  as AssetJourneyAcceptanceRowDto;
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
  AssetJourneyMaintenanceControllerAccept201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyMaintenanceControllerAccept201ResponseBuilder();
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
