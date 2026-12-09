//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/record_boundary_calendar_term_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_calendar_draft_dto.g.dart';

/// RecordBoundaryCalendarDraftDto
///
/// Properties:
/// * [intentId] - Client intent; a replay returns the same draft
/// * [academicYearId]
/// * [terms]
@BuiltValue()
abstract class RecordBoundaryCalendarDraftDto
    implements
        Built<
          RecordBoundaryCalendarDraftDto,
          RecordBoundaryCalendarDraftDtoBuilder
        > {
  /// Client intent; a replay returns the same draft
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'terms')
  BuiltList<RecordBoundaryCalendarTermDto> get terms;

  RecordBoundaryCalendarDraftDto._();

  factory RecordBoundaryCalendarDraftDto([
    void updates(RecordBoundaryCalendarDraftDtoBuilder b),
  ]) = _$RecordBoundaryCalendarDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryCalendarDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryCalendarDraftDto> get serializer =>
      _$RecordBoundaryCalendarDraftDtoSerializer();
}

class _$RecordBoundaryCalendarDraftDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryCalendarDraftDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryCalendarDraftDto,
    _$RecordBoundaryCalendarDraftDto,
  ];

  @override
  final String wireName = r'RecordBoundaryCalendarDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryCalendarDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    yield r'terms';
    yield serializers.serialize(
      object.terms,
      specifiedType: const FullType(BuiltList, [
        FullType(RecordBoundaryCalendarTermDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryCalendarDraftDto object, {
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
    required RecordBoundaryCalendarDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        case r'terms':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RecordBoundaryCalendarTermDto),
                    ]),
                  )
                  as BuiltList<RecordBoundaryCalendarTermDto>;
          result.terms.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryCalendarDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryCalendarDraftDtoBuilder();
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
