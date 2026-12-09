//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_calendar_draft_error_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_calendar_validation_dto.g.dart';

/// RecordBoundaryCalendarValidationDto
///
/// Properties:
/// * [id]
/// * [status]
/// * [errors]
@BuiltValue()
abstract class RecordBoundaryCalendarValidationDto
    implements
        Built<
          RecordBoundaryCalendarValidationDto,
          RecordBoundaryCalendarValidationDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'errors')
  BuiltList<RecordBoundaryCalendarDraftErrorDto> get errors;

  RecordBoundaryCalendarValidationDto._();

  factory RecordBoundaryCalendarValidationDto([
    void updates(RecordBoundaryCalendarValidationDtoBuilder b),
  ]) = _$RecordBoundaryCalendarValidationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryCalendarValidationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryCalendarValidationDto> get serializer =>
      _$RecordBoundaryCalendarValidationDtoSerializer();
}

class _$RecordBoundaryCalendarValidationDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryCalendarValidationDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryCalendarValidationDto,
    _$RecordBoundaryCalendarValidationDto,
  ];

  @override
  final String wireName = r'RecordBoundaryCalendarValidationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryCalendarValidationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'errors';
    yield serializers.serialize(
      object.errors,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundaryCalendarDraftErrorDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryCalendarValidationDto object, {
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
    required RecordBoundaryCalendarValidationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'errors':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordBoundaryCalendarDraftErrorDto),
                    ]),
                  )
                  as BuiltList<RecordBoundaryCalendarDraftErrorDto>;
          result.errors.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryCalendarValidationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryCalendarValidationDtoBuilder();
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
