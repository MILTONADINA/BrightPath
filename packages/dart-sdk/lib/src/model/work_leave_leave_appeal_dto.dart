//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'work_leave_leave_appeal_dto.g.dart';

/// WorkLeaveLeaveAppealDto
///
/// Properties:
/// * [intentId]
/// * [expectedVersion]
/// * [grounds]
@BuiltValue()
abstract class WorkLeaveLeaveAppealDto
    implements Built<WorkLeaveLeaveAppealDto, WorkLeaveLeaveAppealDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  @BuiltValueField(wireName: r'grounds')
  String get grounds;

  WorkLeaveLeaveAppealDto._();

  factory WorkLeaveLeaveAppealDto([
    void updates(WorkLeaveLeaveAppealDtoBuilder b),
  ]) = _$WorkLeaveLeaveAppealDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WorkLeaveLeaveAppealDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WorkLeaveLeaveAppealDto> get serializer =>
      _$WorkLeaveLeaveAppealDtoSerializer();
}

class _$WorkLeaveLeaveAppealDtoSerializer
    implements PrimitiveSerializer<WorkLeaveLeaveAppealDto> {
  @override
  final Iterable<Type> types = const [
    WorkLeaveLeaveAppealDto,
    _$WorkLeaveLeaveAppealDto,
  ];

  @override
  final String wireName = r'WorkLeaveLeaveAppealDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WorkLeaveLeaveAppealDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
    yield r'grounds';
    yield serializers.serialize(
      object.grounds,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WorkLeaveLeaveAppealDto object, {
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
    required WorkLeaveLeaveAppealDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        case r'grounds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grounds = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WorkLeaveLeaveAppealDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WorkLeaveLeaveAppealDtoBuilder();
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
