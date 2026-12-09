//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_recognition_publication_view_dto.g.dart';

/// ActivityRecognitionPublicationViewDto
///
/// Properties:
/// * [recognitionId]
/// * [state] - PUBLISHED, or the current state when the intent is replayed
/// * [minimization]
@BuiltValue()
abstract class ActivityRecognitionPublicationViewDto
    implements
        Built<
          ActivityRecognitionPublicationViewDto,
          ActivityRecognitionPublicationViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'recognition_id')
  String get recognitionId;

  /// PUBLISHED, or the current state when the intent is replayed
  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'minimization')
  ActivityRecognitionPublicationViewDtoMinimizationEnum get minimization;
  // enum minimizationEnum {  label_only,  };

  ActivityRecognitionPublicationViewDto._();

  factory ActivityRecognitionPublicationViewDto([
    void updates(ActivityRecognitionPublicationViewDtoBuilder b),
  ]) = _$ActivityRecognitionPublicationViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityRecognitionPublicationViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityRecognitionPublicationViewDto> get serializer =>
      _$ActivityRecognitionPublicationViewDtoSerializer();
}

class _$ActivityRecognitionPublicationViewDtoSerializer
    implements PrimitiveSerializer<ActivityRecognitionPublicationViewDto> {
  @override
  final Iterable<Type> types = const [
    ActivityRecognitionPublicationViewDto,
    _$ActivityRecognitionPublicationViewDto,
  ];

  @override
  final String wireName = r'ActivityRecognitionPublicationViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityRecognitionPublicationViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'recognition_id';
    yield serializers.serialize(
      object.recognitionId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'minimization';
    yield serializers.serialize(
      object.minimization,
      specifiedType: const FullType(
        ActivityRecognitionPublicationViewDtoMinimizationEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityRecognitionPublicationViewDto object, {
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
    required ActivityRecognitionPublicationViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recognition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recognitionId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'minimization':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivityRecognitionPublicationViewDtoMinimizationEnum,
                    ),
                  )
                  as ActivityRecognitionPublicationViewDtoMinimizationEnum;
          result.minimization = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityRecognitionPublicationViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityRecognitionPublicationViewDtoBuilder();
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

class ActivityRecognitionPublicationViewDtoMinimizationEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'label_only')
  static const ActivityRecognitionPublicationViewDtoMinimizationEnum labelOnly =
      _$activityRecognitionPublicationViewDtoMinimizationEnum_labelOnly;

  static Serializer<ActivityRecognitionPublicationViewDtoMinimizationEnum>
  get serializer =>
      _$activityRecognitionPublicationViewDtoMinimizationEnumSerializer;

  const ActivityRecognitionPublicationViewDtoMinimizationEnum._(String name)
    : super(name);

  static BuiltSet<ActivityRecognitionPublicationViewDtoMinimizationEnum>
  get values => _$activityRecognitionPublicationViewDtoMinimizationEnumValues;
  static ActivityRecognitionPublicationViewDtoMinimizationEnum valueOf(
    String name,
  ) => _$activityRecognitionPublicationViewDtoMinimizationEnumValueOf(name);
}
