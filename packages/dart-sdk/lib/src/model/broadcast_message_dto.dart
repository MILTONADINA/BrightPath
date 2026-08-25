//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'broadcast_message_dto.g.dart';

/// BroadcastMessageDto
///
/// Properties:
/// * [subject] - Subject line (advisory)
/// * [body] - Message body
/// * [priority] - Priority label (advisory)
/// * [recipientType] - Audience
@BuiltValue()
abstract class BroadcastMessageDto
    implements Built<BroadcastMessageDto, BroadcastMessageDtoBuilder> {
  /// Subject line (advisory)
  @BuiltValueField(wireName: r'subject')
  String? get subject;

  /// Message body
  @BuiltValueField(wireName: r'body')
  String get body;

  /// Priority label (advisory)
  @BuiltValueField(wireName: r'priority')
  String? get priority;

  /// Audience
  @BuiltValueField(wireName: r'recipientType')
  BroadcastMessageDtoRecipientTypeEnum get recipientType;
  // enum recipientTypeEnum {  all,  all_parents,  all_staff,  all_teachers,  all_students,  };

  BroadcastMessageDto._();

  factory BroadcastMessageDto([void updates(BroadcastMessageDtoBuilder b)]) =
      _$BroadcastMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(BroadcastMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<BroadcastMessageDto> get serializer =>
      _$BroadcastMessageDtoSerializer();
}

class _$BroadcastMessageDtoSerializer
    implements PrimitiveSerializer<BroadcastMessageDto> {
  @override
  final Iterable<Type> types = const [
    BroadcastMessageDto,
    _$BroadcastMessageDto,
  ];

  @override
  final String wireName = r'BroadcastMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    BroadcastMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.subject != null) {
      yield r'subject';
      yield serializers.serialize(
        object.subject,
        specifiedType: const FullType(String),
      );
    }
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
    if (object.priority != null) {
      yield r'priority';
      yield serializers.serialize(
        object.priority,
        specifiedType: const FullType(String),
      );
    }
    yield r'recipientType';
    yield serializers.serialize(
      object.recipientType,
      specifiedType: const FullType(BroadcastMessageDtoRecipientTypeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    BroadcastMessageDto object, {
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
    required BroadcastMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        case r'priority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.priority = valueDes;
          break;
        case r'recipientType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      BroadcastMessageDtoRecipientTypeEnum,
                    ),
                  )
                  as BroadcastMessageDtoRecipientTypeEnum;
          result.recipientType = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  BroadcastMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = BroadcastMessageDtoBuilder();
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

class BroadcastMessageDtoRecipientTypeEnum extends EnumClass {
  /// Audience
  @BuiltValueEnumConst(wireName: r'all')
  static const BroadcastMessageDtoRecipientTypeEnum all =
      _$broadcastMessageDtoRecipientTypeEnum_all;

  /// Audience
  @BuiltValueEnumConst(wireName: r'all_parents')
  static const BroadcastMessageDtoRecipientTypeEnum allParents =
      _$broadcastMessageDtoRecipientTypeEnum_allParents;

  /// Audience
  @BuiltValueEnumConst(wireName: r'all_staff')
  static const BroadcastMessageDtoRecipientTypeEnum allStaff =
      _$broadcastMessageDtoRecipientTypeEnum_allStaff;

  /// Audience
  @BuiltValueEnumConst(wireName: r'all_teachers')
  static const BroadcastMessageDtoRecipientTypeEnum allTeachers =
      _$broadcastMessageDtoRecipientTypeEnum_allTeachers;

  /// Audience
  @BuiltValueEnumConst(wireName: r'all_students')
  static const BroadcastMessageDtoRecipientTypeEnum allStudents =
      _$broadcastMessageDtoRecipientTypeEnum_allStudents;

  static Serializer<BroadcastMessageDtoRecipientTypeEnum> get serializer =>
      _$broadcastMessageDtoRecipientTypeEnumSerializer;

  const BroadcastMessageDtoRecipientTypeEnum._(String name) : super(name);

  static BuiltSet<BroadcastMessageDtoRecipientTypeEnum> get values =>
      _$broadcastMessageDtoRecipientTypeEnumValues;
  static BroadcastMessageDtoRecipientTypeEnum valueOf(String name) =>
      _$broadcastMessageDtoRecipientTypeEnumValueOf(name);
}
