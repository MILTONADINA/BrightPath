//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'access_item_dto.g.dart';

/// AccessItemDto
///
/// Properties:
/// * [id]
/// * [label]
/// * [version]
/// * [profile]
/// * [target]
/// * [state]
/// * [content]
/// * [reason]
/// * [evidence]
/// * [provenance]
/// * [from]
/// * [until]
/// * [published]
/// * [reviewable]
/// * [current]
/// * [studentId]
/// * [guardianUserId]
/// * [materialId]
/// * [policyId]
/// * [projection]
/// * [publicationVersion]
/// * [releaseProfileVersion]
@BuiltValue()
abstract class AccessItemDto
    implements Built<AccessItemDto, AccessItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'version')
  num? get version;

  @BuiltValueField(wireName: r'profile')
  String? get profile;

  @BuiltValueField(wireName: r'target')
  String? get target;

  @BuiltValueField(wireName: r'state')
  String? get state;

  @BuiltValueField(wireName: r'content')
  String? get content;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'evidence')
  String? get evidence;

  @BuiltValueField(wireName: r'provenance')
  String? get provenance;

  @BuiltValueField(wireName: r'from')
  String? get from;

  @BuiltValueField(wireName: r'until')
  String? get until;

  @BuiltValueField(wireName: r'published')
  bool? get published;

  @BuiltValueField(wireName: r'reviewable')
  bool? get reviewable;

  @BuiltValueField(wireName: r'current')
  bool? get current;

  @BuiltValueField(wireName: r'studentId')
  String? get studentId;

  @BuiltValueField(wireName: r'guardianUserId')
  String? get guardianUserId;

  @BuiltValueField(wireName: r'materialId')
  String? get materialId;

  @BuiltValueField(wireName: r'policyId')
  String? get policyId;

  @BuiltValueField(wireName: r'projection')
  String? get projection;

  @BuiltValueField(wireName: r'publicationVersion')
  num? get publicationVersion;

  @BuiltValueField(wireName: r'releaseProfileVersion')
  String? get releaseProfileVersion;

  AccessItemDto._();

  factory AccessItemDto([void updates(AccessItemDtoBuilder b)]) =
      _$AccessItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AccessItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AccessItemDto> get serializer =>
      _$AccessItemDtoSerializer();
}

class _$AccessItemDtoSerializer implements PrimitiveSerializer<AccessItemDto> {
  @override
  final Iterable<Type> types = const [AccessItemDto, _$AccessItemDto];

  @override
  final String wireName = r'AccessItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AccessItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    if (object.version != null) {
      yield r'version';
      yield serializers.serialize(
        object.version,
        specifiedType: const FullType(num),
      );
    }
    if (object.profile != null) {
      yield r'profile';
      yield serializers.serialize(
        object.profile,
        specifiedType: const FullType(String),
      );
    }
    if (object.target != null) {
      yield r'target';
      yield serializers.serialize(
        object.target,
        specifiedType: const FullType(String),
      );
    }
    if (object.state != null) {
      yield r'state';
      yield serializers.serialize(
        object.state,
        specifiedType: const FullType(String),
      );
    }
    if (object.content != null) {
      yield r'content';
      yield serializers.serialize(
        object.content,
        specifiedType: const FullType(String),
      );
    }
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidence != null) {
      yield r'evidence';
      yield serializers.serialize(
        object.evidence,
        specifiedType: const FullType(String),
      );
    }
    if (object.provenance != null) {
      yield r'provenance';
      yield serializers.serialize(
        object.provenance,
        specifiedType: const FullType(String),
      );
    }
    if (object.from != null) {
      yield r'from';
      yield serializers.serialize(
        object.from,
        specifiedType: const FullType(String),
      );
    }
    if (object.until != null) {
      yield r'until';
      yield serializers.serialize(
        object.until,
        specifiedType: const FullType(String),
      );
    }
    if (object.published != null) {
      yield r'published';
      yield serializers.serialize(
        object.published,
        specifiedType: const FullType(bool),
      );
    }
    if (object.reviewable != null) {
      yield r'reviewable';
      yield serializers.serialize(
        object.reviewable,
        specifiedType: const FullType(bool),
      );
    }
    if (object.current != null) {
      yield r'current';
      yield serializers.serialize(
        object.current,
        specifiedType: const FullType(bool),
      );
    }
    if (object.studentId != null) {
      yield r'studentId';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.guardianUserId != null) {
      yield r'guardianUserId';
      yield serializers.serialize(
        object.guardianUserId,
        specifiedType: const FullType(String),
      );
    }
    if (object.materialId != null) {
      yield r'materialId';
      yield serializers.serialize(
        object.materialId,
        specifiedType: const FullType(String),
      );
    }
    if (object.policyId != null) {
      yield r'policyId';
      yield serializers.serialize(
        object.policyId,
        specifiedType: const FullType(String),
      );
    }
    if (object.projection != null) {
      yield r'projection';
      yield serializers.serialize(
        object.projection,
        specifiedType: const FullType(String),
      );
    }
    if (object.publicationVersion != null) {
      yield r'publicationVersion';
      yield serializers.serialize(
        object.publicationVersion,
        specifiedType: const FullType(num),
      );
    }
    if (object.releaseProfileVersion != null) {
      yield r'releaseProfileVersion';
      yield serializers.serialize(
        object.releaseProfileVersion,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AccessItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AccessItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'label':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.label = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.version = valueDes;
          break;
        case r'profile':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.profile = valueDes;
          break;
        case r'target':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.target = valueDes;
          break;
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
        case r'content':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.content = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'evidence':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.evidence = valueDes;
          break;
        case r'provenance':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.provenance = valueDes;
          break;
        case r'from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.from = valueDes;
          break;
        case r'until':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.until = valueDes;
          break;
        case r'published':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.published = valueDes;
          break;
        case r'reviewable':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.reviewable = valueDes;
          break;
        case r'current':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.current = valueDes;
          break;
        case r'studentId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'guardianUserId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.guardianUserId = valueDes;
          break;
        case r'materialId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.materialId = valueDes;
          break;
        case r'policyId':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.policyId = valueDes;
          break;
        case r'projection':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.projection = valueDes;
          break;
        case r'publicationVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.publicationVersion = valueDes;
          break;
        case r'releaseProfileVersion':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.releaseProfileVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AccessItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AccessItemDtoBuilder();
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
