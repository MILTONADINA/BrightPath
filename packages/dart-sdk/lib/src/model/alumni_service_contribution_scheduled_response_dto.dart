//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_service_contribution_scheduled_response_dto.g.dart';

/// AlumniServiceContributionScheduledResponseDto
///
/// Properties:
/// * [id] - Schedule id
/// * [state]
@BuiltValue()
abstract class AlumniServiceContributionScheduledResponseDto
    implements
        Built<
          AlumniServiceContributionScheduledResponseDto,
          AlumniServiceContributionScheduledResponseDtoBuilder
        > {
  /// Schedule id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  AlumniServiceContributionScheduledResponseDtoStateEnum get state;
  // enum stateEnum {  SCHEDULED,  };

  AlumniServiceContributionScheduledResponseDto._();

  factory AlumniServiceContributionScheduledResponseDto([
    void updates(AlumniServiceContributionScheduledResponseDtoBuilder b),
  ]) = _$AlumniServiceContributionScheduledResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniServiceContributionScheduledResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniServiceContributionScheduledResponseDto>
  get serializer => _$AlumniServiceContributionScheduledResponseDtoSerializer();
}

class _$AlumniServiceContributionScheduledResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniServiceContributionScheduledResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniServiceContributionScheduledResponseDto,
    _$AlumniServiceContributionScheduledResponseDto,
  ];

  @override
  final String wireName = r'AlumniServiceContributionScheduledResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniServiceContributionScheduledResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AlumniServiceContributionScheduledResponseDtoStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniServiceContributionScheduledResponseDto object, {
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
    required AlumniServiceContributionScheduledResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AlumniServiceContributionScheduledResponseDtoStateEnum,
                    ),
                  )
                  as AlumniServiceContributionScheduledResponseDtoStateEnum;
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
  AlumniServiceContributionScheduledResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniServiceContributionScheduledResponseDtoBuilder();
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

class AlumniServiceContributionScheduledResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SCHEDULED')
  static const AlumniServiceContributionScheduledResponseDtoStateEnum
  SCHEDULED =
      _$alumniServiceContributionScheduledResponseDtoStateEnum_SCHEDULED;

  static Serializer<AlumniServiceContributionScheduledResponseDtoStateEnum>
  get serializer =>
      _$alumniServiceContributionScheduledResponseDtoStateEnumSerializer;

  const AlumniServiceContributionScheduledResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniServiceContributionScheduledResponseDtoStateEnum>
  get values => _$alumniServiceContributionScheduledResponseDtoStateEnumValues;
  static AlumniServiceContributionScheduledResponseDtoStateEnum valueOf(
    String name,
  ) => _$alumniServiceContributionScheduledResponseDtoStateEnumValueOf(name);
}
