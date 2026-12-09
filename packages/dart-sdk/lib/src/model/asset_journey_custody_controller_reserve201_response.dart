//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/asset_journey_reservation_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_custody_controller_reserve201_response.g.dart';

/// AssetJourneyCustodyControllerReserve201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyCustodyControllerReserve201Response
    implements
        Built<
          AssetJourneyCustodyControllerReserve201Response,
          AssetJourneyCustodyControllerReserve201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssetJourneyReservationRowDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssetJourneyCustodyControllerReserve201Response._();

  factory AssetJourneyCustodyControllerReserve201Response([
    void updates(AssetJourneyCustodyControllerReserve201ResponseBuilder b),
  ]) = _$AssetJourneyCustodyControllerReserve201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AssetJourneyCustodyControllerReserve201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyCustodyControllerReserve201Response>
  get serializer =>
      _$AssetJourneyCustodyControllerReserve201ResponseSerializer();
}

class _$AssetJourneyCustodyControllerReserve201ResponseSerializer
    implements
        PrimitiveSerializer<AssetJourneyCustodyControllerReserve201Response> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyCustodyControllerReserve201Response,
    _$AssetJourneyCustodyControllerReserve201Response,
  ];

  @override
  final String wireName = r'AssetJourneyCustodyControllerReserve201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyCustodyControllerReserve201Response object, {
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
      specifiedType: const FullType(AssetJourneyReservationRowDto),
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
    AssetJourneyCustodyControllerReserve201Response object, {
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
    required AssetJourneyCustodyControllerReserve201ResponseBuilder result,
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
                      AssetJourneyReservationRowDto,
                    ),
                  )
                  as AssetJourneyReservationRowDto;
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
  AssetJourneyCustodyControllerReserve201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyCustodyControllerReserve201ResponseBuilder();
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
