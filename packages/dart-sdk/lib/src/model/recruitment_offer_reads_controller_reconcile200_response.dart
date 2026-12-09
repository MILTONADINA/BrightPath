//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/recruitment_offer_intent_outcome_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_offer_reads_controller_reconcile200_response.g.dart';

/// RecruitmentOfferReadsControllerReconcile200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class RecruitmentOfferReadsControllerReconcile200Response
    implements
        Built<
          RecruitmentOfferReadsControllerReconcile200Response,
          RecruitmentOfferReadsControllerReconcile200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RecruitmentOfferIntentOutcomeDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  RecruitmentOfferReadsControllerReconcile200Response._();

  factory RecruitmentOfferReadsControllerReconcile200Response([
    void updates(RecruitmentOfferReadsControllerReconcile200ResponseBuilder b),
  ]) = _$RecruitmentOfferReadsControllerReconcile200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    RecruitmentOfferReadsControllerReconcile200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentOfferReadsControllerReconcile200Response>
  get serializer =>
      _$RecruitmentOfferReadsControllerReconcile200ResponseSerializer();
}

class _$RecruitmentOfferReadsControllerReconcile200ResponseSerializer
    implements
        PrimitiveSerializer<
          RecruitmentOfferReadsControllerReconcile200Response
        > {
  @override
  final Iterable<Type> types = const [
    RecruitmentOfferReadsControllerReconcile200Response,
    _$RecruitmentOfferReadsControllerReconcile200Response,
  ];

  @override
  final String wireName =
      r'RecruitmentOfferReadsControllerReconcile200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentOfferReadsControllerReconcile200Response object, {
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
      specifiedType: const FullType(RecruitmentOfferIntentOutcomeDto),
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
    RecruitmentOfferReadsControllerReconcile200Response object, {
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
    required RecruitmentOfferReadsControllerReconcile200ResponseBuilder result,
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
                      RecruitmentOfferIntentOutcomeDto,
                    ),
                  )
                  as RecruitmentOfferIntentOutcomeDto;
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
  RecruitmentOfferReadsControllerReconcile200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentOfferReadsControllerReconcile200ResponseBuilder();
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
