//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_minimised_examiner_view.g.dart';

/// UniversityResearchMinimisedExaminerView
///
/// Properties:
/// * [examinerRef] - First 8 characters of the id
/// * [purpose]
@BuiltValue()
abstract class UniversityResearchMinimisedExaminerView
    implements
        Built<
          UniversityResearchMinimisedExaminerView,
          UniversityResearchMinimisedExaminerViewBuilder
        > {
  /// First 8 characters of the id
  @BuiltValueField(wireName: r'examinerRef')
  String get examinerRef;

  @BuiltValueField(wireName: r'purpose')
  UniversityResearchMinimisedExaminerViewPurposeEnum get purpose;
  // enum purposeEnum {  examination,  };

  UniversityResearchMinimisedExaminerView._();

  factory UniversityResearchMinimisedExaminerView([
    void updates(UniversityResearchMinimisedExaminerViewBuilder b),
  ]) = _$UniversityResearchMinimisedExaminerView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchMinimisedExaminerViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchMinimisedExaminerView> get serializer =>
      _$UniversityResearchMinimisedExaminerViewSerializer();
}

class _$UniversityResearchMinimisedExaminerViewSerializer
    implements PrimitiveSerializer<UniversityResearchMinimisedExaminerView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchMinimisedExaminerView,
    _$UniversityResearchMinimisedExaminerView,
  ];

  @override
  final String wireName = r'UniversityResearchMinimisedExaminerView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchMinimisedExaminerView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'examinerRef';
    yield serializers.serialize(
      object.examinerRef,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        UniversityResearchMinimisedExaminerViewPurposeEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchMinimisedExaminerView object, {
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
    required UniversityResearchMinimisedExaminerViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'examinerRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examinerRef = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchMinimisedExaminerViewPurposeEnum,
                    ),
                  )
                  as UniversityResearchMinimisedExaminerViewPurposeEnum;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchMinimisedExaminerView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchMinimisedExaminerViewBuilder();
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

class UniversityResearchMinimisedExaminerViewPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'examination')
  static const UniversityResearchMinimisedExaminerViewPurposeEnum examination =
      _$universityResearchMinimisedExaminerViewPurposeEnum_examination;

  static Serializer<UniversityResearchMinimisedExaminerViewPurposeEnum>
  get serializer =>
      _$universityResearchMinimisedExaminerViewPurposeEnumSerializer;

  const UniversityResearchMinimisedExaminerViewPurposeEnum._(String name)
    : super(name);

  static BuiltSet<UniversityResearchMinimisedExaminerViewPurposeEnum>
  get values => _$universityResearchMinimisedExaminerViewPurposeEnumValues;
  static UniversityResearchMinimisedExaminerViewPurposeEnum valueOf(
    String name,
  ) => _$universityResearchMinimisedExaminerViewPurposeEnumValueOf(name);
}
