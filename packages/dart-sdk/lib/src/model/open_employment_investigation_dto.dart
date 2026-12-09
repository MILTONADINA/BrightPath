//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'open_employment_investigation_dto.g.dart';

/// OpenEmploymentInvestigationDto
///
/// Properties:
/// * [intentId] - Client-generated intent id; a replay returns the same investigation
/// * [subjectStaffId] - Employee whose conduct is investigated
/// * [investigatorStaffId] - Conflict-checked investigator; must not be the subject or the complainant
@BuiltValue()
abstract class OpenEmploymentInvestigationDto
    implements
        Built<
          OpenEmploymentInvestigationDto,
          OpenEmploymentInvestigationDtoBuilder
        > {
  /// Client-generated intent id; a replay returns the same investigation
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Employee whose conduct is investigated
  @BuiltValueField(wireName: r'subject_staff_id')
  String get subjectStaffId;

  /// Conflict-checked investigator; must not be the subject or the complainant
  @BuiltValueField(wireName: r'investigator_staff_id')
  String get investigatorStaffId;

  OpenEmploymentInvestigationDto._();

  factory OpenEmploymentInvestigationDto([
    void updates(OpenEmploymentInvestigationDtoBuilder b),
  ]) = _$OpenEmploymentInvestigationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(OpenEmploymentInvestigationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<OpenEmploymentInvestigationDto> get serializer =>
      _$OpenEmploymentInvestigationDtoSerializer();
}

class _$OpenEmploymentInvestigationDtoSerializer
    implements PrimitiveSerializer<OpenEmploymentInvestigationDto> {
  @override
  final Iterable<Type> types = const [
    OpenEmploymentInvestigationDto,
    _$OpenEmploymentInvestigationDto,
  ];

  @override
  final String wireName = r'OpenEmploymentInvestigationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    OpenEmploymentInvestigationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'subject_staff_id';
    yield serializers.serialize(
      object.subjectStaffId,
      specifiedType: const FullType(String),
    );
    yield r'investigator_staff_id';
    yield serializers.serialize(
      object.investigatorStaffId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    OpenEmploymentInvestigationDto object, {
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
    required OpenEmploymentInvestigationDtoBuilder result,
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
        case r'subject_staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectStaffId = valueDes;
          break;
        case r'investigator_staff_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.investigatorStaffId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  OpenEmploymentInvestigationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = OpenEmploymentInvestigationDtoBuilder();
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
