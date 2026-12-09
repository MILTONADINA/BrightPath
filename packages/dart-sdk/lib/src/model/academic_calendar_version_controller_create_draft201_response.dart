//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/record_boundary_calendar_view_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_calendar_version_controller_create_draft201_response.g.dart';

/// AcademicCalendarVersionControllerCreateDraft201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AcademicCalendarVersionControllerCreateDraft201Response
    implements
        Built<
          AcademicCalendarVersionControllerCreateDraft201Response,
          AcademicCalendarVersionControllerCreateDraft201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  RecordBoundaryCalendarViewDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AcademicCalendarVersionControllerCreateDraft201Response._();

  factory AcademicCalendarVersionControllerCreateDraft201Response([
    void updates(
      AcademicCalendarVersionControllerCreateDraft201ResponseBuilder b,
    ),
  ]) = _$AcademicCalendarVersionControllerCreateDraft201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AcademicCalendarVersionControllerCreateDraft201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicCalendarVersionControllerCreateDraft201Response>
  get serializer =>
      _$AcademicCalendarVersionControllerCreateDraft201ResponseSerializer();
}

class _$AcademicCalendarVersionControllerCreateDraft201ResponseSerializer
    implements
        PrimitiveSerializer<
          AcademicCalendarVersionControllerCreateDraft201Response
        > {
  @override
  final Iterable<Type> types = const [
    AcademicCalendarVersionControllerCreateDraft201Response,
    _$AcademicCalendarVersionControllerCreateDraft201Response,
  ];

  @override
  final String wireName =
      r'AcademicCalendarVersionControllerCreateDraft201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicCalendarVersionControllerCreateDraft201Response object, {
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
      specifiedType: const FullType(RecordBoundaryCalendarViewDto),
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
    AcademicCalendarVersionControllerCreateDraft201Response object, {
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
    required AcademicCalendarVersionControllerCreateDraft201ResponseBuilder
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
                      RecordBoundaryCalendarViewDto,
                    ),
                  )
                  as RecordBoundaryCalendarViewDto;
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
  AcademicCalendarVersionControllerCreateDraft201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AcademicCalendarVersionControllerCreateDraft201ResponseBuilder();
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
