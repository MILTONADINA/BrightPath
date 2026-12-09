//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'select_pathway_dto.g.dart';

/// SelectPathwayDto
///
/// Properties:
/// * [studentId]
/// * [pathwayId]
/// * [academicYearId]
/// * [selectedElectives]
/// * [selectionDate]
/// * [status] - Ignored — always created pending
/// * [approvedBy] - Ignored on create
/// * [approvedAt] - Ignored on create
@BuiltValue()
abstract class SelectPathwayDto
    implements Built<SelectPathwayDto, SelectPathwayDtoBuilder> {
  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'pathway_id')
  String get pathwayId;

  @BuiltValueField(wireName: r'academic_year_id')
  String get academicYearId;

  @BuiltValueField(wireName: r'selected_electives')
  BuiltList<String>? get selectedElectives;

  @BuiltValueField(wireName: r'selection_date')
  String? get selectionDate;

  /// Ignored — always created pending
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Ignored on create
  @BuiltValueField(wireName: r'approved_by')
  String? get approvedBy;

  /// Ignored on create
  @BuiltValueField(wireName: r'approved_at')
  String? get approvedAt;

  SelectPathwayDto._();

  factory SelectPathwayDto([void updates(SelectPathwayDtoBuilder b)]) =
      _$SelectPathwayDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SelectPathwayDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SelectPathwayDto> get serializer =>
      _$SelectPathwayDtoSerializer();
}

class _$SelectPathwayDtoSerializer
    implements PrimitiveSerializer<SelectPathwayDto> {
  @override
  final Iterable<Type> types = const [SelectPathwayDto, _$SelectPathwayDto];

  @override
  final String wireName = r'SelectPathwayDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SelectPathwayDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'pathway_id';
    yield serializers.serialize(
      object.pathwayId,
      specifiedType: const FullType(String),
    );
    yield r'academic_year_id';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
    if (object.selectedElectives != null) {
      yield r'selected_electives';
      yield serializers.serialize(
        object.selectedElectives,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
    if (object.selectionDate != null) {
      yield r'selection_date';
      yield serializers.serialize(
        object.selectionDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.approvedBy != null) {
      yield r'approved_by';
      yield serializers.serialize(
        object.approvedBy,
        specifiedType: const FullType(String),
      );
    }
    if (object.approvedAt != null) {
      yield r'approved_at';
      yield serializers.serialize(
        object.approvedAt,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    SelectPathwayDto object, {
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
    required SelectPathwayDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'pathway_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.pathwayId = valueDes;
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
        case r'selected_electives':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.selectedElectives.replace(valueDes);
          break;
        case r'selection_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.selectionDate = valueDes;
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
        case r'approved_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedBy = valueDes;
          break;
        case r'approved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SelectPathwayDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SelectPathwayDtoBuilder();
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
