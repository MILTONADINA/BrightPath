//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_participant_data_access_view.g.dart';

/// UniversityResearchParticipantDataAccessView
///
/// Properties:
/// * [projectId]
/// * [purpose]
/// * [access]
@BuiltValue()
abstract class UniversityResearchParticipantDataAccessView
    implements
        Built<
          UniversityResearchParticipantDataAccessView,
          UniversityResearchParticipantDataAccessViewBuilder
        > {
  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'purpose')
  UniversityResearchParticipantDataAccessViewPurposeEnum get purpose;
  // enum purposeEnum {  participant_data,  };

  @BuiltValueField(wireName: r'access')
  UniversityResearchParticipantDataAccessViewAccessEnum get access;
  // enum accessEnum {  granted,  };

  UniversityResearchParticipantDataAccessView._();

  factory UniversityResearchParticipantDataAccessView([
    void updates(UniversityResearchParticipantDataAccessViewBuilder b),
  ]) = _$UniversityResearchParticipantDataAccessView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchParticipantDataAccessViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchParticipantDataAccessView>
  get serializer => _$UniversityResearchParticipantDataAccessViewSerializer();
}

class _$UniversityResearchParticipantDataAccessViewSerializer
    implements
        PrimitiveSerializer<UniversityResearchParticipantDataAccessView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchParticipantDataAccessView,
    _$UniversityResearchParticipantDataAccessView,
  ];

  @override
  final String wireName = r'UniversityResearchParticipantDataAccessView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchParticipantDataAccessView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'project_id';
    yield serializers.serialize(
      object.projectId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(
        UniversityResearchParticipantDataAccessViewPurposeEnum,
      ),
    );
    yield r'access';
    yield serializers.serialize(
      object.access,
      specifiedType: const FullType(
        UniversityResearchParticipantDataAccessViewAccessEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchParticipantDataAccessView object, {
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
    required UniversityResearchParticipantDataAccessViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'project_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchParticipantDataAccessViewPurposeEnum,
                    ),
                  )
                  as UniversityResearchParticipantDataAccessViewPurposeEnum;
          result.purpose = valueDes;
          break;
        case r'access':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityResearchParticipantDataAccessViewAccessEnum,
                    ),
                  )
                  as UniversityResearchParticipantDataAccessViewAccessEnum;
          result.access = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchParticipantDataAccessView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchParticipantDataAccessViewBuilder();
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

class UniversityResearchParticipantDataAccessViewPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'participant_data')
  static const UniversityResearchParticipantDataAccessViewPurposeEnum
  participantData =
      _$universityResearchParticipantDataAccessViewPurposeEnum_participantData;

  static Serializer<UniversityResearchParticipantDataAccessViewPurposeEnum>
  get serializer =>
      _$universityResearchParticipantDataAccessViewPurposeEnumSerializer;

  const UniversityResearchParticipantDataAccessViewPurposeEnum._(String name)
    : super(name);

  static BuiltSet<UniversityResearchParticipantDataAccessViewPurposeEnum>
  get values => _$universityResearchParticipantDataAccessViewPurposeEnumValues;
  static UniversityResearchParticipantDataAccessViewPurposeEnum valueOf(
    String name,
  ) => _$universityResearchParticipantDataAccessViewPurposeEnumValueOf(name);
}

class UniversityResearchParticipantDataAccessViewAccessEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'granted')
  static const UniversityResearchParticipantDataAccessViewAccessEnum granted =
      _$universityResearchParticipantDataAccessViewAccessEnum_granted;

  static Serializer<UniversityResearchParticipantDataAccessViewAccessEnum>
  get serializer =>
      _$universityResearchParticipantDataAccessViewAccessEnumSerializer;

  const UniversityResearchParticipantDataAccessViewAccessEnum._(String name)
    : super(name);

  static BuiltSet<UniversityResearchParticipantDataAccessViewAccessEnum>
  get values => _$universityResearchParticipantDataAccessViewAccessEnumValues;
  static UniversityResearchParticipantDataAccessViewAccessEnum valueOf(
    String name,
  ) => _$universityResearchParticipantDataAccessViewAccessEnumValueOf(name);
}
