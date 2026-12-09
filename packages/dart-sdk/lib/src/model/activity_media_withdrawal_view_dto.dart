//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'activity_media_withdrawal_view_dto.g.dart';

/// ActivityMediaWithdrawalViewDto
///
/// Properties:
/// * [mediaPublicationId]
/// * [state]
@BuiltValue()
abstract class ActivityMediaWithdrawalViewDto
    implements
        Built<
          ActivityMediaWithdrawalViewDto,
          ActivityMediaWithdrawalViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'media_publication_id')
  String get mediaPublicationId;

  @BuiltValueField(wireName: r'state')
  ActivityMediaWithdrawalViewDtoStateEnum get state;
  // enum stateEnum {  WITHDRAWN,  };

  ActivityMediaWithdrawalViewDto._();

  factory ActivityMediaWithdrawalViewDto([
    void updates(ActivityMediaWithdrawalViewDtoBuilder b),
  ]) = _$ActivityMediaWithdrawalViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ActivityMediaWithdrawalViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ActivityMediaWithdrawalViewDto> get serializer =>
      _$ActivityMediaWithdrawalViewDtoSerializer();
}

class _$ActivityMediaWithdrawalViewDtoSerializer
    implements PrimitiveSerializer<ActivityMediaWithdrawalViewDto> {
  @override
  final Iterable<Type> types = const [
    ActivityMediaWithdrawalViewDto,
    _$ActivityMediaWithdrawalViewDto,
  ];

  @override
  final String wireName = r'ActivityMediaWithdrawalViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ActivityMediaWithdrawalViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'media_publication_id';
    yield serializers.serialize(
      object.mediaPublicationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(ActivityMediaWithdrawalViewDtoStateEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ActivityMediaWithdrawalViewDto object, {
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
    required ActivityMediaWithdrawalViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'media_publication_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.mediaPublicationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ActivityMediaWithdrawalViewDtoStateEnum,
                    ),
                  )
                  as ActivityMediaWithdrawalViewDtoStateEnum;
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
  ActivityMediaWithdrawalViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ActivityMediaWithdrawalViewDtoBuilder();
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

class ActivityMediaWithdrawalViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const ActivityMediaWithdrawalViewDtoStateEnum WITHDRAWN =
      _$activityMediaWithdrawalViewDtoStateEnum_WITHDRAWN;

  static Serializer<ActivityMediaWithdrawalViewDtoStateEnum> get serializer =>
      _$activityMediaWithdrawalViewDtoStateEnumSerializer;

  const ActivityMediaWithdrawalViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<ActivityMediaWithdrawalViewDtoStateEnum> get values =>
      _$activityMediaWithdrawalViewDtoStateEnumValues;
  static ActivityMediaWithdrawalViewDtoStateEnum valueOf(String name) =>
      _$activityMediaWithdrawalViewDtoStateEnumValueOf(name);
}
