//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_recognition_withdrawal_view_dto.g.dart';

/// ActivityRecognitionWithdrawalViewDto
///
/// Properties:
/// * [recognitionId]
/// * [state]
@BuiltValue()
abstract class ActivityRecognitionWithdrawalViewDto
    implements
        Built<
          ActivityRecognitionWithdrawalViewDto,
          ActivityRecognitionWithdrawalViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'recognition_id')
  String get recognitionId;

  @BuiltValueField(wireName: r'state')
  ActivityRecognitionWithdrawalViewDtoStateEnum get state;
  // enum stateEnum {  WITHDRAWN,  };

  ActivityRecognitionWithdrawalViewDto._();

  factory ActivityRecognitionWithdrawalViewDto([
    void updates(ActivityRecognitionWithdrawalViewDtoBuilder b),
  ]) = _$ActivityRecognitionWithdrawalViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityRecognitionWithdrawalViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityRecognitionWithdrawalViewDto> get serializer =>
      _$ActivityRecognitionWithdrawalViewDtoSerializer();
}

class _$ActivityRecognitionWithdrawalViewDtoSerializer
    implements PrimitiveSerializer<ActivityRecognitionWithdrawalViewDto> {
  @override
  final Iterable<Type> types = const [
    ActivityRecognitionWithdrawalViewDto,
    _$ActivityRecognitionWithdrawalViewDto,
  ];

  @override
  final String wireName = r'ActivityRecognitionWithdrawalViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityRecognitionWithdrawalViewDto object, {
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
      specifiedType: const FullType(
        ActivityRecognitionWithdrawalViewDtoStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityRecognitionWithdrawalViewDto object, {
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
    required ActivityRecognitionWithdrawalViewDtoBuilder result,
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
                    specifiedType: const FullType(
                      ActivityRecognitionWithdrawalViewDtoStateEnum,
                    ),
                  )
                  as ActivityRecognitionWithdrawalViewDtoStateEnum;
          result.state = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ActivityRecognitionWithdrawalViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityRecognitionWithdrawalViewDtoBuilder();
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

class ActivityRecognitionWithdrawalViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const ActivityRecognitionWithdrawalViewDtoStateEnum WITHDRAWN =
      _$activityRecognitionWithdrawalViewDtoStateEnum_WITHDRAWN;

  static Serializer<ActivityRecognitionWithdrawalViewDtoStateEnum>
  get serializer => _$activityRecognitionWithdrawalViewDtoStateEnumSerializer;

  const ActivityRecognitionWithdrawalViewDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<ActivityRecognitionWithdrawalViewDtoStateEnum> get values =>
      _$activityRecognitionWithdrawalViewDtoStateEnumValues;
  static ActivityRecognitionWithdrawalViewDtoStateEnum valueOf(String name) =>
      _$activityRecognitionWithdrawalViewDtoStateEnumValueOf(name);
}
