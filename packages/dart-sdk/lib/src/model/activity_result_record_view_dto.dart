//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_result_record_view_dto.g.dart';

/// ActivityResultRecordViewDto
///
/// Properties:
/// * [resultId]
/// * [version]
/// * [recognition]
@BuiltValue()
abstract class ActivityResultRecordViewDto
    implements
        Built<ActivityResultRecordViewDto, ActivityResultRecordViewDtoBuilder> {
  @BuiltValueField(wireName: r'result_id')
  String get resultId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'recognition')
  ActivityResultRecordViewDtoRecognitionEnum get recognition;
  // enum recognitionEnum {  WITHHELD,  };

  ActivityResultRecordViewDto._();

  factory ActivityResultRecordViewDto([
    void updates(ActivityResultRecordViewDtoBuilder b),
  ]) = _$ActivityResultRecordViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityResultRecordViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityResultRecordViewDto> get serializer =>
      _$ActivityResultRecordViewDtoSerializer();
}

class _$ActivityResultRecordViewDtoSerializer
    implements PrimitiveSerializer<ActivityResultRecordViewDto> {
  @override
  final Iterable<Type> types = const [
    ActivityResultRecordViewDto,
    _$ActivityResultRecordViewDto,
  ];

  @override
  final String wireName = r'ActivityResultRecordViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityResultRecordViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'result_id';
    yield serializers.serialize(
      object.resultId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'recognition';
    yield serializers.serialize(
      object.recognition,
      specifiedType: const FullType(ActivityResultRecordViewDtoRecognitionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityResultRecordViewDto object, {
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
    required ActivityResultRecordViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'result_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resultId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'recognition':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivityResultRecordViewDtoRecognitionEnum,
                    ),
                  )
                  as ActivityResultRecordViewDtoRecognitionEnum;
          result.recognition = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityResultRecordViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityResultRecordViewDtoBuilder();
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

class ActivityResultRecordViewDtoRecognitionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'WITHHELD')
  static const ActivityResultRecordViewDtoRecognitionEnum WITHHELD =
      _$activityResultRecordViewDtoRecognitionEnum_WITHHELD;

  static Serializer<ActivityResultRecordViewDtoRecognitionEnum>
  get serializer => _$activityResultRecordViewDtoRecognitionEnumSerializer;

  const ActivityResultRecordViewDtoRecognitionEnum._(String name) : super(name);

  static BuiltSet<ActivityResultRecordViewDtoRecognitionEnum> get values =>
      _$activityResultRecordViewDtoRecognitionEnumValues;
  static ActivityResultRecordViewDtoRecognitionEnum valueOf(String name) =>
      _$activityResultRecordViewDtoRecognitionEnumValueOf(name);
}
