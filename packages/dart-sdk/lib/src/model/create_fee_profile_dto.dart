//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_fee_profile_dto.g.dart';

/// CreateFeeProfileDto
///
/// Properties:
/// * [name]
/// * [amount]
/// * [description]
/// * [isMandatory]
/// * [schoolId] - School/organization id
@BuiltValue()
abstract class CreateFeeProfileDto
    implements Built<CreateFeeProfileDto, CreateFeeProfileDtoBuilder> {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'is_mandatory')
  bool? get isMandatory;

  /// School/organization id
  @BuiltValueField(wireName: r'school_id')
  String? get schoolId;

  CreateFeeProfileDto._();

  factory CreateFeeProfileDto([void updates(CreateFeeProfileDtoBuilder b)]) =
      _$CreateFeeProfileDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateFeeProfileDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateFeeProfileDto> get serializer =>
      _$CreateFeeProfileDtoSerializer();
}

class _$CreateFeeProfileDtoSerializer
    implements PrimitiveSerializer<CreateFeeProfileDto> {
  @override
  final Iterable<Type> types = const [
    CreateFeeProfileDto,
    _$CreateFeeProfileDto,
  ];

  @override
  final String wireName = r'CreateFeeProfileDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateFeeProfileDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.isMandatory != null) {
      yield r'is_mandatory';
      yield serializers.serialize(
        object.isMandatory,
        specifiedType: const FullType(bool),
      );
    }
    if (object.schoolId != null) {
      yield r'school_id';
      yield serializers.serialize(
        object.schoolId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateFeeProfileDto object, {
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
    required CreateFeeProfileDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'is_mandatory':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.isMandatory = valueDes;
          break;
        case r'school_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateFeeProfileDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateFeeProfileDtoBuilder();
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
