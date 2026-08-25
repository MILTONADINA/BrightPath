//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_requisition_dto.g.dart';

/// CreateRequisitionDto
///
/// Properties:
/// * [clientRequestId] - Stable client-generated identity for this logical request
/// * [organizationId] - Required when the authorizing role spans several schools
/// * [title]
/// * [category]
/// * [description]
/// * [estimatedCost]
/// * [priority]
@BuiltValue()
abstract class CreateRequisitionDto
    implements Built<CreateRequisitionDto, CreateRequisitionDtoBuilder> {
  /// Stable client-generated identity for this logical request
  @BuiltValueField(wireName: r'client_request_id')
  String get clientRequestId;

  /// Required when the authorizing role spans several schools
  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'category')
  String get category;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'estimated_cost')
  String get estimatedCost;

  @BuiltValueField(wireName: r'priority')
  CreateRequisitionDtoPriorityEnum get priority;
  // enum priorityEnum {  low,  normal,  high,  urgent,  };

  CreateRequisitionDto._();

  factory CreateRequisitionDto([void updates(CreateRequisitionDtoBuilder b)]) =
      _$CreateRequisitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateRequisitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateRequisitionDto> get serializer =>
      _$CreateRequisitionDtoSerializer();
}

class _$CreateRequisitionDtoSerializer
    implements PrimitiveSerializer<CreateRequisitionDto> {
  @override
  final Iterable<Type> types = const [
    CreateRequisitionDto,
    _$CreateRequisitionDto,
  ];

  @override
  final String wireName = r'CreateRequisitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateRequisitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'client_request_id';
    yield serializers.serialize(
      object.clientRequestId,
      specifiedType: const FullType(String),
    );
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'category';
    yield serializers.serialize(
      object.category,
      specifiedType: const FullType(String),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    yield r'estimated_cost';
    yield serializers.serialize(
      object.estimatedCost,
      specifiedType: const FullType(String),
    );
    yield r'priority';
    yield serializers.serialize(
      object.priority,
      specifiedType: const FullType(CreateRequisitionDtoPriorityEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateRequisitionDto object, {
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
    required CreateRequisitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'client_request_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.clientRequestId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'category':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.category = valueDes;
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
        case r'estimated_cost':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.estimatedCost = valueDes;
          break;
        case r'priority':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateRequisitionDtoPriorityEnum,
                    ),
                  )
                  as CreateRequisitionDtoPriorityEnum;
          result.priority = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateRequisitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateRequisitionDtoBuilder();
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

class CreateRequisitionDtoPriorityEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'low')
  static const CreateRequisitionDtoPriorityEnum low =
      _$createRequisitionDtoPriorityEnum_low;
  @BuiltValueEnumConst(wireName: r'normal')
  static const CreateRequisitionDtoPriorityEnum normal =
      _$createRequisitionDtoPriorityEnum_normal;
  @BuiltValueEnumConst(wireName: r'high')
  static const CreateRequisitionDtoPriorityEnum high =
      _$createRequisitionDtoPriorityEnum_high;
  @BuiltValueEnumConst(wireName: r'urgent')
  static const CreateRequisitionDtoPriorityEnum urgent =
      _$createRequisitionDtoPriorityEnum_urgent;

  static Serializer<CreateRequisitionDtoPriorityEnum> get serializer =>
      _$createRequisitionDtoPriorityEnumSerializer;

  const CreateRequisitionDtoPriorityEnum._(String name) : super(name);

  static BuiltSet<CreateRequisitionDtoPriorityEnum> get values =>
      _$createRequisitionDtoPriorityEnumValues;
  static CreateRequisitionDtoPriorityEnum valueOf(String name) =>
      _$createRequisitionDtoPriorityEnumValueOf(name);
}
