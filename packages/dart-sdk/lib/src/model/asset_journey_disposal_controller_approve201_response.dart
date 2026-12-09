//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/asset_journey_disposal_approval_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_disposal_controller_approve201_response.g.dart';

/// AssetJourneyDisposalControllerApprove201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssetJourneyDisposalControllerApprove201Response
    implements
        Built<
          AssetJourneyDisposalControllerApprove201Response,
          AssetJourneyDisposalControllerApprove201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssetJourneyDisposalApprovalRowDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssetJourneyDisposalControllerApprove201Response._();

  factory AssetJourneyDisposalControllerApprove201Response([
    void updates(AssetJourneyDisposalControllerApprove201ResponseBuilder b),
  ]) = _$AssetJourneyDisposalControllerApprove201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AssetJourneyDisposalControllerApprove201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyDisposalControllerApprove201Response>
  get serializer =>
      _$AssetJourneyDisposalControllerApprove201ResponseSerializer();
}

class _$AssetJourneyDisposalControllerApprove201ResponseSerializer
    implements
        PrimitiveSerializer<AssetJourneyDisposalControllerApprove201Response> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyDisposalControllerApprove201Response,
    _$AssetJourneyDisposalControllerApprove201Response,
  ];

  @override
  final String wireName = r'AssetJourneyDisposalControllerApprove201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyDisposalControllerApprove201Response object, {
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
      specifiedType: const FullType(AssetJourneyDisposalApprovalRowDto),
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
    AssetJourneyDisposalControllerApprove201Response object, {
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
    required AssetJourneyDisposalControllerApprove201ResponseBuilder result,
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
                      AssetJourneyDisposalApprovalRowDto,
                    ),
                  )
                  as AssetJourneyDisposalApprovalRowDto;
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
  AssetJourneyDisposalControllerApprove201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyDisposalControllerApprove201ResponseBuilder();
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
