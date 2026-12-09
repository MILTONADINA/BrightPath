//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_security_round_dto.g.dart';

/// CreateSecurityRoundDto
///
/// Properties:
/// * [id] - Client-supplied id (offline idempotency)
/// * [checkpoint] - Checkpoint patrolled
/// * [status]
/// * [notes]
@BuiltValue()
abstract class CreateSecurityRoundDto
    implements Built<CreateSecurityRoundDto, CreateSecurityRoundDtoBuilder> {
  /// Client-supplied id (offline idempotency)
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Checkpoint patrolled
  @BuiltValueField(wireName: r'checkpoint')
  String get checkpoint;

  @BuiltValueField(wireName: r'status')
  CreateSecurityRoundDtoStatusEnum? get status;
  // enum statusEnum {  clear,  issue,  };

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  CreateSecurityRoundDto._();

  factory CreateSecurityRoundDto([
    void updates(CreateSecurityRoundDtoBuilder b),
  ]) = _$CreateSecurityRoundDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateSecurityRoundDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateSecurityRoundDto> get serializer =>
      _$CreateSecurityRoundDtoSerializer();
}

class _$CreateSecurityRoundDtoSerializer
    implements PrimitiveSerializer<CreateSecurityRoundDto> {
  @override
  final Iterable<Type> types = const [
    CreateSecurityRoundDto,
    _$CreateSecurityRoundDto,
  ];

  @override
  final String wireName = r'CreateSecurityRoundDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateSecurityRoundDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'checkpoint';
    yield serializers.serialize(
      object.checkpoint,
      specifiedType: const FullType(String),
    );
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(CreateSecurityRoundDtoStatusEnum),
      );
    }
    if (object.notes != null) {
      yield r'notes';
      yield serializers.serialize(
        object.notes,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateSecurityRoundDto object, {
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
    required CreateSecurityRoundDtoBuilder result,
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
        case r'checkpoint':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.checkpoint = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateSecurityRoundDtoStatusEnum,
                    ),
                  )
                  as CreateSecurityRoundDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.notes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateSecurityRoundDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateSecurityRoundDtoBuilder();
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

class CreateSecurityRoundDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clear')
  static const CreateSecurityRoundDtoStatusEnum clear =
      _$createSecurityRoundDtoStatusEnum_clear;
  @BuiltValueEnumConst(wireName: r'issue')
  static const CreateSecurityRoundDtoStatusEnum issue =
      _$createSecurityRoundDtoStatusEnum_issue;

  static Serializer<CreateSecurityRoundDtoStatusEnum> get serializer =>
      _$createSecurityRoundDtoStatusEnumSerializer;

  const CreateSecurityRoundDtoStatusEnum._(String name) : super(name);

  static BuiltSet<CreateSecurityRoundDtoStatusEnum> get values =>
      _$createSecurityRoundDtoStatusEnumValues;
  static CreateSecurityRoundDtoStatusEnum valueOf(String name) =>
      _$createSecurityRoundDtoStatusEnumValueOf(name);
}
