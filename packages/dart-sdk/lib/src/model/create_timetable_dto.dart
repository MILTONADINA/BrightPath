//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_timetable_dto.g.dart';

/// CreateTimetableDto
///
/// Properties:
/// * [name] - Timetable name
/// * [organizationId] - Organization ID (ignored; resolved from tenant server-side)
/// * [academicYearId] - Academic year ID
/// * [termId] - Term ID
/// * [type] - Timetable type
/// * [effectiveFrom] - Effective from (date)
/// * [effectiveTo] - Effective to (date)
/// * [isActive] - Whether this timetable is active
@BuiltValue()
abstract class CreateTimetableDto
    implements Built<CreateTimetableDto, CreateTimetableDtoBuilder> {
  /// Timetable name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Organization ID (ignored; resolved from tenant server-side)
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  /// Academic year ID
  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  /// Term ID
  @BuiltValueField(wireName: r'term_id')
  String? get termId;

  /// Timetable type
  @BuiltValueField(wireName: r'type')
  String get type;

  /// Effective from (date)
  @BuiltValueField(wireName: r'effective_from')
  String get effectiveFrom;

  /// Effective to (date)
  @BuiltValueField(wireName: r'effective_to')
  String? get effectiveTo;

  /// Whether this timetable is active
  @BuiltValueField(wireName: r'is_active')
  bool? get isActive;

  CreateTimetableDto._();

  factory CreateTimetableDto([void updates(CreateTimetableDtoBuilder b)]) =
      _$CreateTimetableDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateTimetableDtoBuilder b) => b..isActive = false;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateTimetableDto> get serializer =>
      _$CreateTimetableDtoSerializer();
}

class _$CreateTimetableDtoSerializer
    implements PrimitiveSerializer<CreateTimetableDto> {
  @override
  final Iterable<Type> types = const [CreateTimetableDto, _$CreateTimetableDto];

  @override
  final String wireName = r'CreateTimetableDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateTimetableDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    if (object.termId != null) {
      yield r'term_id';
      yield serializers.serialize(
        object.termId,
        specifiedType: const FullType(String),
      );
    }
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(String),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(String),
    );
    if (object.effectiveTo != null) {
      yield r'effective_to';
      yield serializers.serialize(
        object.effectiveTo,
        specifiedType: const FullType(String),
      );
    }
    if (object.isActive != null) {
      yield r'is_active';
      yield serializers.serialize(
        object.isActive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateTimetableDto object, {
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
    required CreateTimetableDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'term_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.termId = valueDes;
          break;
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.type = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        case r'effective_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveTo = valueDes;
          break;
        case r'is_active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isActive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateTimetableDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateTimetableDtoBuilder();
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
