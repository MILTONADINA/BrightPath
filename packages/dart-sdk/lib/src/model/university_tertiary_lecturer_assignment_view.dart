//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_lecturer_assignment_view.g.dart';

/// UniversityTertiaryLecturerAssignmentView
///
/// Properties:
/// * [status]
/// * [assignmentId]
/// * [staffId]
/// * [offeringId]
/// * [ruleVersion]
@BuiltValue()
abstract class UniversityTertiaryLecturerAssignmentView
    implements
        Built<
          UniversityTertiaryLecturerAssignmentView,
          UniversityTertiaryLecturerAssignmentViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiaryLecturerAssignmentViewStatusEnum get status;
  // enum statusEnum {  assigned,  replayed,  ended,  already_ended,  };

  @BuiltValueField(wireName: r'assignment_id')
  String get assignmentId;

  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'rule_version')
  int get ruleVersion;

  UniversityTertiaryLecturerAssignmentView._();

  factory UniversityTertiaryLecturerAssignmentView([
    void updates(UniversityTertiaryLecturerAssignmentViewBuilder b),
  ]) = _$UniversityTertiaryLecturerAssignmentView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryLecturerAssignmentViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryLecturerAssignmentView> get serializer =>
      _$UniversityTertiaryLecturerAssignmentViewSerializer();
}

class _$UniversityTertiaryLecturerAssignmentViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryLecturerAssignmentView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryLecturerAssignmentView,
    _$UniversityTertiaryLecturerAssignmentView,
  ];

  @override
  final String wireName = r'UniversityTertiaryLecturerAssignmentView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryLecturerAssignmentView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiaryLecturerAssignmentViewStatusEnum,
      ),
    );
    yield r'assignment_id';
    yield serializers.serialize(
      object.assignmentId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'rule_version';
    yield serializers.serialize(
      object.ruleVersion,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryLecturerAssignmentView object, {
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
    required UniversityTertiaryLecturerAssignmentViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryLecturerAssignmentViewStatusEnum,
                    ),
                  )
                  as UniversityTertiaryLecturerAssignmentViewStatusEnum;
          result.status = valueDes;
          break;
        case r'assignment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assignmentId = valueDes;
          break;
        case r'staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.staffId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'rule_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.ruleVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryLecturerAssignmentView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryLecturerAssignmentViewBuilder();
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

class UniversityTertiaryLecturerAssignmentViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'assigned')
  static const UniversityTertiaryLecturerAssignmentViewStatusEnum assigned =
      _$universityTertiaryLecturerAssignmentViewStatusEnum_assigned;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiaryLecturerAssignmentViewStatusEnum replayed =
      _$universityTertiaryLecturerAssignmentViewStatusEnum_replayed;
  @BuiltValueEnumConst(wireName: r'ended')
  static const UniversityTertiaryLecturerAssignmentViewStatusEnum ended =
      _$universityTertiaryLecturerAssignmentViewStatusEnum_ended;
  @BuiltValueEnumConst(wireName: r'already_ended')
  static const UniversityTertiaryLecturerAssignmentViewStatusEnum alreadyEnded =
      _$universityTertiaryLecturerAssignmentViewStatusEnum_alreadyEnded;

  static Serializer<UniversityTertiaryLecturerAssignmentViewStatusEnum>
  get serializer =>
      _$universityTertiaryLecturerAssignmentViewStatusEnumSerializer;

  const UniversityTertiaryLecturerAssignmentViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryLecturerAssignmentViewStatusEnum>
  get values => _$universityTertiaryLecturerAssignmentViewStatusEnumValues;
  static UniversityTertiaryLecturerAssignmentViewStatusEnum valueOf(
    String name,
  ) => _$universityTertiaryLecturerAssignmentViewStatusEnumValueOf(name);
}
