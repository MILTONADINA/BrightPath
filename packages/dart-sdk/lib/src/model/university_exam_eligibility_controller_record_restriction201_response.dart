//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/university_exam_restriction_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_eligibility_controller_record_restriction201_response.g.dart';

/// UniversityExamEligibilityControllerRecordRestriction201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class UniversityExamEligibilityControllerRecordRestriction201Response
    implements
        Built<
          UniversityExamEligibilityControllerRecordRestriction201Response,
          UniversityExamEligibilityControllerRecordRestriction201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  UniversityExamRestrictionView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  UniversityExamEligibilityControllerRecordRestriction201Response._();

  factory UniversityExamEligibilityControllerRecordRestriction201Response([
    void updates(
      UniversityExamEligibilityControllerRecordRestriction201ResponseBuilder b,
    ),
  ]) = _$UniversityExamEligibilityControllerRecordRestriction201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    UniversityExamEligibilityControllerRecordRestriction201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    UniversityExamEligibilityControllerRecordRestriction201Response
  >
  get serializer =>
      _$UniversityExamEligibilityControllerRecordRestriction201ResponseSerializer();
}

class _$UniversityExamEligibilityControllerRecordRestriction201ResponseSerializer
    implements
        PrimitiveSerializer<
          UniversityExamEligibilityControllerRecordRestriction201Response
        > {
  @override
  final Iterable<Type> types = const [
    UniversityExamEligibilityControllerRecordRestriction201Response,
    _$UniversityExamEligibilityControllerRecordRestriction201Response,
  ];

  @override
  final String wireName =
      r'UniversityExamEligibilityControllerRecordRestriction201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamEligibilityControllerRecordRestriction201Response object, {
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
      specifiedType: const FullType(UniversityExamRestrictionView),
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
    UniversityExamEligibilityControllerRecordRestriction201Response object, {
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
    required UniversityExamEligibilityControllerRecordRestriction201ResponseBuilder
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
                      UniversityExamRestrictionView,
                    ),
                  )
                  as UniversityExamRestrictionView;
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
  UniversityExamEligibilityControllerRecordRestriction201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        UniversityExamEligibilityControllerRecordRestriction201ResponseBuilder();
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
