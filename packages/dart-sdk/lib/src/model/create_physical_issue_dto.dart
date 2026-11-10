//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_physical_issue_dto.g.dart';

/// CreatePhysicalIssueDto
///
/// Properties:
/// * [recipientId] - The confirmed recipient receiving the physical issue
@BuiltValue()
abstract class CreatePhysicalIssueDto
    implements Built<CreatePhysicalIssueDto, CreatePhysicalIssueDtoBuilder> {
  /// The confirmed recipient receiving the physical issue
  @BuiltValueField(wireName: r'recipient_id')
  String get recipientId;

  CreatePhysicalIssueDto._();

  factory CreatePhysicalIssueDto([
    void updates(CreatePhysicalIssueDtoBuilder b),
  ]) = _$CreatePhysicalIssueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreatePhysicalIssueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreatePhysicalIssueDto> get serializer =>
      _$CreatePhysicalIssueDtoSerializer();
}

class _$CreatePhysicalIssueDtoSerializer
    implements PrimitiveSerializer<CreatePhysicalIssueDto> {
  @override
  final Iterable<Type> types = const [
    CreatePhysicalIssueDto,
    _$CreatePhysicalIssueDto,
  ];

  @override
  final String wireName = r'CreatePhysicalIssueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreatePhysicalIssueDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'recipient_id';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreatePhysicalIssueDto object, {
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
    required CreatePhysicalIssueDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'recipient_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.recipientId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreatePhysicalIssueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreatePhysicalIssueDtoBuilder();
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
