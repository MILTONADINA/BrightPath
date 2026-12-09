//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_research_minimised_examiner_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_examiner_appointment_view.g.dart';

/// UniversityResearchExaminerAppointmentView
///
/// Properties:
/// * [id]
/// * [projectId]
/// * [examiner]
/// * [external_]
/// * [ruleVersion]
/// * [createdAt]
@BuiltValue()
abstract class UniversityResearchExaminerAppointmentView
    implements
        Built<
          UniversityResearchExaminerAppointmentView,
          UniversityResearchExaminerAppointmentViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'examiner')
  UniversityResearchMinimisedExaminerView get examiner;

  @BuiltValueField(wireName: r'external')
  bool get external_;

  @BuiltValueField(wireName: r'rule_version')
  int get ruleVersion;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  UniversityResearchExaminerAppointmentView._();

  factory UniversityResearchExaminerAppointmentView([
    void updates(UniversityResearchExaminerAppointmentViewBuilder b),
  ]) = _$UniversityResearchExaminerAppointmentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchExaminerAppointmentViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchExaminerAppointmentView> get serializer =>
      _$UniversityResearchExaminerAppointmentViewSerializer();
}

class _$UniversityResearchExaminerAppointmentViewSerializer
    implements PrimitiveSerializer<UniversityResearchExaminerAppointmentView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchExaminerAppointmentView,
    _$UniversityResearchExaminerAppointmentView,
  ];

  @override
  final String wireName = r'UniversityResearchExaminerAppointmentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchExaminerAppointmentView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'project_id';
    yield serializers.serialize(
      object.projectId,
      specifiedType: const FullType(String),
    );
    yield r'examiner';
    yield serializers.serialize(
      object.examiner,
      specifiedType: const FullType(UniversityResearchMinimisedExaminerView),
    );
    yield r'external';
    yield serializers.serialize(
      object.external_,
      specifiedType: const FullType(bool),
    );
    yield r'rule_version';
    yield serializers.serialize(
      object.ruleVersion,
      specifiedType: const FullType(int),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchExaminerAppointmentView object, {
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
    required UniversityResearchExaminerAppointmentViewBuilder result,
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
        case r'project_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectId = valueDes;
          break;
        case r'examiner':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchMinimisedExaminerView,
                    ),
                  )
                  as UniversityResearchMinimisedExaminerView;
          result.examiner.replace(valueDes);
          break;
        case r'external':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.external_ = valueDes;
          break;
        case r'rule_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.ruleVersion = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchExaminerAppointmentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchExaminerAppointmentViewBuilder();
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
