//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/research_review_state_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_review_receipt_controller_record201_response.g.dart';

/// UniversityResearchReviewReceiptControllerRecord201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityResearchReviewReceiptControllerRecord201Response
    implements
        Built<
          UniversityResearchReviewReceiptControllerRecord201Response,
          UniversityResearchReviewReceiptControllerRecord201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ResearchReviewStateDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityResearchReviewReceiptControllerRecord201Response._();

  factory UniversityResearchReviewReceiptControllerRecord201Response([
    void updates(
      UniversityResearchReviewReceiptControllerRecord201ResponseBuilder b,
    ),
  ]) = _$UniversityResearchReviewReceiptControllerRecord201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityResearchReviewReceiptControllerRecord201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchReviewReceiptControllerRecord201Response>
  get serializer =>
      _$UniversityResearchReviewReceiptControllerRecord201ResponseSerializer();
}

class _$UniversityResearchReviewReceiptControllerRecord201ResponseSerializer
    implements
        PrimitiveSerializer<
          UniversityResearchReviewReceiptControllerRecord201Response
        > {
  @override
  final Iterable<Type> types = const [
    UniversityResearchReviewReceiptControllerRecord201Response,
    _$UniversityResearchReviewReceiptControllerRecord201Response,
  ];

  @override
  final String wireName =
      r'UniversityResearchReviewReceiptControllerRecord201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchReviewReceiptControllerRecord201Response object, {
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
      specifiedType: const FullType(ResearchReviewStateDto),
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
    UniversityResearchReviewReceiptControllerRecord201Response object, {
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
    required UniversityResearchReviewReceiptControllerRecord201ResponseBuilder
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
                    specifiedType: const FullType(ResearchReviewStateDto),
                  )
                  as ResearchReviewStateDto;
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
  UniversityResearchReviewReceiptControllerRecord201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityResearchReviewReceiptControllerRecord201ResponseBuilder();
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
