//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_exam_eligibility_policy_view.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_eligibility_controller_record_policy201_response.g.dart';

/// UniversityExamEligibilityControllerRecordPolicy201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityExamEligibilityControllerRecordPolicy201Response
    implements
        Built<
          UniversityExamEligibilityControllerRecordPolicy201Response,
          UniversityExamEligibilityControllerRecordPolicy201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  UniversityExamEligibilityPolicyView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityExamEligibilityControllerRecordPolicy201Response._();

  factory UniversityExamEligibilityControllerRecordPolicy201Response([
    void updates(
      UniversityExamEligibilityControllerRecordPolicy201ResponseBuilder b,
    ),
  ]) = _$UniversityExamEligibilityControllerRecordPolicy201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityExamEligibilityControllerRecordPolicy201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamEligibilityControllerRecordPolicy201Response>
  get serializer =>
      _$UniversityExamEligibilityControllerRecordPolicy201ResponseSerializer();
}

class _$UniversityExamEligibilityControllerRecordPolicy201ResponseSerializer
    implements
        PrimitiveSerializer<
          UniversityExamEligibilityControllerRecordPolicy201Response
        > {
  @override
  final Iterable<Type> types = const [
    UniversityExamEligibilityControllerRecordPolicy201Response,
    _$UniversityExamEligibilityControllerRecordPolicy201Response,
  ];

  @override
  final String wireName =
      r'UniversityExamEligibilityControllerRecordPolicy201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamEligibilityControllerRecordPolicy201Response object, {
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
      specifiedType: const FullType(UniversityExamEligibilityPolicyView),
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
    UniversityExamEligibilityControllerRecordPolicy201Response object, {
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
    required UniversityExamEligibilityControllerRecordPolicy201ResponseBuilder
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
                    specifiedType: const FullType(
                      UniversityExamEligibilityPolicyView,
                    ),
                  )
                  as UniversityExamEligibilityPolicyView;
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
  UniversityExamEligibilityControllerRecordPolicy201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityExamEligibilityControllerRecordPolicy201ResponseBuilder();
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
