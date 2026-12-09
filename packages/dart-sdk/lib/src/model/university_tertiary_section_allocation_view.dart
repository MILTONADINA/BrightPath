//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_section_allocation_view.g.dart';

/// UniversityTertiarySectionAllocationView
///
/// Properties:
/// * [status]
/// * [allocationId]
/// * [offeringId]
/// * [studentId]
/// * [sectionId]
/// * [policyVersion]
@BuiltValue()
abstract class UniversityTertiarySectionAllocationView
    implements
        Built<
          UniversityTertiarySectionAllocationView,
          UniversityTertiarySectionAllocationViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiarySectionAllocationViewStatusEnum get status;
  // enum statusEnum {  allocated,  replayed,  };

  @BuiltValueField(wireName: r'allocation_id')
  String get allocationId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'section_id')
  String get sectionId;

  @BuiltValueField(wireName: r'policy_version')
  int get policyVersion;

  UniversityTertiarySectionAllocationView._();

  factory UniversityTertiarySectionAllocationView([
    void updates(UniversityTertiarySectionAllocationViewBuilder b),
  ]) = _$UniversityTertiarySectionAllocationView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiarySectionAllocationViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiarySectionAllocationView> get serializer =>
      _$UniversityTertiarySectionAllocationViewSerializer();
}

class _$UniversityTertiarySectionAllocationViewSerializer
    implements PrimitiveSerializer<UniversityTertiarySectionAllocationView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiarySectionAllocationView,
    _$UniversityTertiarySectionAllocationView,
  ];

  @override
  final String wireName = r'UniversityTertiarySectionAllocationView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiarySectionAllocationView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiarySectionAllocationViewStatusEnum,
      ),
    );
    yield r'allocation_id';
    yield serializers.serialize(
      object.allocationId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'section_id';
    yield serializers.serialize(
      object.sectionId,
      specifiedType: const FullType(String),
    );
    yield r'policy_version';
    yield serializers.serialize(
      object.policyVersion,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiarySectionAllocationView object, {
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
    required UniversityTertiarySectionAllocationViewBuilder result,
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
                      UniversityTertiarySectionAllocationViewStatusEnum,
                    ),
                  )
                  as UniversityTertiarySectionAllocationViewStatusEnum;
          result.status = valueDes;
          break;
        case r'allocation_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.allocationId = valueDes;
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
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'section_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sectionId = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.policyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiarySectionAllocationView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiarySectionAllocationViewBuilder();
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

class UniversityTertiarySectionAllocationViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'allocated')
  static const UniversityTertiarySectionAllocationViewStatusEnum allocated =
      _$universityTertiarySectionAllocationViewStatusEnum_allocated;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiarySectionAllocationViewStatusEnum replayed =
      _$universityTertiarySectionAllocationViewStatusEnum_replayed;

  static Serializer<UniversityTertiarySectionAllocationViewStatusEnum>
  get serializer =>
      _$universityTertiarySectionAllocationViewStatusEnumSerializer;

  const UniversityTertiarySectionAllocationViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiarySectionAllocationViewStatusEnum>
  get values => _$universityTertiarySectionAllocationViewStatusEnumValues;
  static UniversityTertiarySectionAllocationViewStatusEnum valueOf(
    String name,
  ) => _$universityTertiarySectionAllocationViewStatusEnumValueOf(name);
}
