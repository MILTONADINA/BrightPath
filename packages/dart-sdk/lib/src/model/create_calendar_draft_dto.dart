//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/calendar_term_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_calendar_draft_dto.g.dart';

/// CreateCalendarDraftDto
///
/// Properties:
/// * [intentId] - Client intent id; a retry with the same id is idempotent
/// * [organizationId] - School (organization) the calendar belongs to
/// * [academicYearId] - Academic year the calendar covers
/// * [terms]
@BuiltValue()
abstract class CreateCalendarDraftDto
    implements Built<CreateCalendarDraftDto, CreateCalendarDraftDtoBuilder> {
  /// Client intent id; a retry with the same id is idempotent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School (organization) the calendar belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Academic year the calendar covers
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'terms')
  BuiltList<CalendarTermDto> get terms;

  CreateCalendarDraftDto._();

  factory CreateCalendarDraftDto([
    void updates(CreateCalendarDraftDtoBuilder b),
  ]) = _$CreateCalendarDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateCalendarDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateCalendarDraftDto> get serializer =>
      _$CreateCalendarDraftDtoSerializer();
}

class _$CreateCalendarDraftDtoSerializer
    implements PrimitiveSerializer<CreateCalendarDraftDto> {
  @override
  final Iterable<Type> types = const [
    CreateCalendarDraftDto,
    _$CreateCalendarDraftDto,
  ];

  @override
  final String wireName = r'CreateCalendarDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateCalendarDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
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
      specifiedType: const FullType(BuiltList, [FullType(CalendarTermDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateCalendarDraftDto object, {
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
    required CreateCalendarDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'academic_year_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.academicYearId = valueDes;
          break;
        case r'terms':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(CalendarTermDto),
            ]),
          ) as BuiltList<CalendarTermDto>;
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
  CreateCalendarDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateCalendarDraftDtoBuilder();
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
