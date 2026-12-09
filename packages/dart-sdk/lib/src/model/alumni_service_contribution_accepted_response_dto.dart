//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_service_contribution_accepted_response_dto.g.dart';

/// AlumniServiceContributionAcceptedResponseDto
///
/// Properties:
/// * [id] - Acceptance id
/// * [state]
@BuiltValue()
abstract class AlumniServiceContributionAcceptedResponseDto
    implements
        Built<
          AlumniServiceContributionAcceptedResponseDto,
          AlumniServiceContributionAcceptedResponseDtoBuilder
        > {
  /// Acceptance id
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  AlumniServiceContributionAcceptedResponseDtoStateEnum get state;
  // enum stateEnum {  ACCEPTED,  };

  AlumniServiceContributionAcceptedResponseDto._();

  factory AlumniServiceContributionAcceptedResponseDto([
    void updates(AlumniServiceContributionAcceptedResponseDtoBuilder b),
  ]) = _$AlumniServiceContributionAcceptedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AlumniServiceContributionAcceptedResponseDtoBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniServiceContributionAcceptedResponseDto>
  get serializer => _$AlumniServiceContributionAcceptedResponseDtoSerializer();
}

class _$AlumniServiceContributionAcceptedResponseDtoSerializer
    implements
        PrimitiveSerializer<AlumniServiceContributionAcceptedResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniServiceContributionAcceptedResponseDto,
    _$AlumniServiceContributionAcceptedResponseDto,
  ];

  @override
  final String wireName = r'AlumniServiceContributionAcceptedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniServiceContributionAcceptedResponseDto object, {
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
        AlumniServiceContributionAcceptedResponseDtoStateEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniServiceContributionAcceptedResponseDto object, {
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
    required AlumniServiceContributionAcceptedResponseDtoBuilder result,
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
                      AlumniServiceContributionAcceptedResponseDtoStateEnum,
                    ),
                  )
                  as AlumniServiceContributionAcceptedResponseDtoStateEnum;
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
  AlumniServiceContributionAcceptedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniServiceContributionAcceptedResponseDtoBuilder();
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

class AlumniServiceContributionAcceptedResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const AlumniServiceContributionAcceptedResponseDtoStateEnum ACCEPTED =
      _$alumniServiceContributionAcceptedResponseDtoStateEnum_ACCEPTED;

  static Serializer<AlumniServiceContributionAcceptedResponseDtoStateEnum>
  get serializer =>
      _$alumniServiceContributionAcceptedResponseDtoStateEnumSerializer;

  const AlumniServiceContributionAcceptedResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AlumniServiceContributionAcceptedResponseDtoStateEnum>
  get values => _$alumniServiceContributionAcceptedResponseDtoStateEnumValues;
  static AlumniServiceContributionAcceptedResponseDtoStateEnum valueOf(
    String name,
  ) => _$alumniServiceContributionAcceptedResponseDtoStateEnumValueOf(name);
}
