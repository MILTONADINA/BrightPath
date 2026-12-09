//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_exam_view_manifest_entry_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_view_manifest_view.g.dart';

/// UniversityExamViewManifestView
///
/// Properties:
/// * [principalId]
/// * [tenantId]
/// * [schoolScope]
/// * [issuedAt]
/// * [views]
/// * [connectedOnly]
/// * [purgeOn]
/// * [uncachedFirstLoadOffline]
@BuiltValue()
abstract class UniversityExamViewManifestView
    implements
        Built<
          UniversityExamViewManifestView,
          UniversityExamViewManifestViewBuilder
        > {
  @BuiltValueField(wireName: r'principal_id')
  String get principalId;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'school_scope')
  UniversityExamViewManifestViewSchoolScopeEnum get schoolScope;
  // enum schoolScopeEnum {  tenant,  };

  @BuiltValueField(wireName: r'issued_at')
  DateTime get issuedAt;

  @BuiltValueField(wireName: r'views')
  BuiltList<UniversityExamViewManifestEntryView> get views;

  @BuiltValueField(wireName: r'connected_only')
  BuiltList<String> get connectedOnly;

  @BuiltValueField(wireName: r'purge_on')
  BuiltList<UniversityExamViewManifestViewPurgeOnEnum> get purgeOn;
  // enum purgeOnEnum {  logout,  principal_switch,  revocation,  device_loss,  };

  @BuiltValueField(wireName: r'uncached_first_load_offline')
  UniversityExamViewManifestViewUncachedFirstLoadOfflineEnum
  get uncachedFirstLoadOffline;
  // enum uncachedFirstLoadOfflineEnum {  connected_path,  };

  UniversityExamViewManifestView._();

  factory UniversityExamViewManifestView([
    void updates(UniversityExamViewManifestViewBuilder b),
  ]) = _$UniversityExamViewManifestView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamViewManifestViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamViewManifestView> get serializer =>
      _$UniversityExamViewManifestViewSerializer();
}

class _$UniversityExamViewManifestViewSerializer
    implements PrimitiveSerializer<UniversityExamViewManifestView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamViewManifestView,
    _$UniversityExamViewManifestView,
  ];

  @override
  final String wireName = r'UniversityExamViewManifestView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamViewManifestView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'principal_id';
    yield serializers.serialize(
      object.principalId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'school_scope';
    yield serializers.serialize(
      object.schoolScope,
      specifiedType: const FullType(
        UniversityExamViewManifestViewSchoolScopeEnum,
      ),
    );
    yield r'issued_at';
    yield serializers.serialize(
      object.issuedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'views';
    yield serializers.serialize(
      object.views,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityExamViewManifestEntryView),
      ]),
    );
    yield r'connected_only';
    yield serializers.serialize(
      object.connectedOnly,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'purge_on';
    yield serializers.serialize(
      object.purgeOn,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityExamViewManifestViewPurgeOnEnum),
      ]),
    );
    yield r'uncached_first_load_offline';
    yield serializers.serialize(
      object.uncachedFirstLoadOffline,
      specifiedType: const FullType(
        UniversityExamViewManifestViewUncachedFirstLoadOfflineEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamViewManifestView object, {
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
    required UniversityExamViewManifestViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.principalId = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'school_scope':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamViewManifestViewSchoolScopeEnum,
                    ),
                  )
                  as UniversityExamViewManifestViewSchoolScopeEnum;
          result.schoolScope = valueDes;
          break;
        case r'issued_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.issuedAt = valueDes;
          break;
        case r'views':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityExamViewManifestEntryView),
                    ]),
                  )
                  as BuiltList<UniversityExamViewManifestEntryView>;
          result.views.replace(valueDes);
          break;
        case r'connected_only':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.connectedOnly.replace(valueDes);
          break;
        case r'purge_on':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityExamViewManifestViewPurgeOnEnum),
                    ]),
                  )
                  as BuiltList<UniversityExamViewManifestViewPurgeOnEnum>;
          result.purgeOn.replace(valueDes);
          break;
        case r'uncached_first_load_offline':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamViewManifestViewUncachedFirstLoadOfflineEnum,
                    ),
                  )
                  as UniversityExamViewManifestViewUncachedFirstLoadOfflineEnum;
          result.uncachedFirstLoadOffline = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamViewManifestView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamViewManifestViewBuilder();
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

class UniversityExamViewManifestViewSchoolScopeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'tenant')
  static const UniversityExamViewManifestViewSchoolScopeEnum tenant =
      _$universityExamViewManifestViewSchoolScopeEnum_tenant;

  static Serializer<UniversityExamViewManifestViewSchoolScopeEnum>
  get serializer => _$universityExamViewManifestViewSchoolScopeEnumSerializer;

  const UniversityExamViewManifestViewSchoolScopeEnum._(String name)
    : super(name);

  static BuiltSet<UniversityExamViewManifestViewSchoolScopeEnum> get values =>
      _$universityExamViewManifestViewSchoolScopeEnumValues;
  static UniversityExamViewManifestViewSchoolScopeEnum valueOf(String name) =>
      _$universityExamViewManifestViewSchoolScopeEnumValueOf(name);
}

class UniversityExamViewManifestViewPurgeOnEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'logout')
  static const UniversityExamViewManifestViewPurgeOnEnum logout =
      _$universityExamViewManifestViewPurgeOnEnum_logout;
  @BuiltValueEnumConst(wireName: r'principal_switch')
  static const UniversityExamViewManifestViewPurgeOnEnum principalSwitch =
      _$universityExamViewManifestViewPurgeOnEnum_principalSwitch;
  @BuiltValueEnumConst(wireName: r'revocation')
  static const UniversityExamViewManifestViewPurgeOnEnum revocation =
      _$universityExamViewManifestViewPurgeOnEnum_revocation;
  @BuiltValueEnumConst(wireName: r'device_loss')
  static const UniversityExamViewManifestViewPurgeOnEnum deviceLoss =
      _$universityExamViewManifestViewPurgeOnEnum_deviceLoss;

  static Serializer<UniversityExamViewManifestViewPurgeOnEnum> get serializer =>
      _$universityExamViewManifestViewPurgeOnEnumSerializer;

  const UniversityExamViewManifestViewPurgeOnEnum._(String name) : super(name);

  static BuiltSet<UniversityExamViewManifestViewPurgeOnEnum> get values =>
      _$universityExamViewManifestViewPurgeOnEnumValues;
  static UniversityExamViewManifestViewPurgeOnEnum valueOf(String name) =>
      _$universityExamViewManifestViewPurgeOnEnumValueOf(name);
}

class UniversityExamViewManifestViewUncachedFirstLoadOfflineEnum
    extends EnumClass {
  @BuiltValueEnumConst(wireName: r'connected_path')
  static const UniversityExamViewManifestViewUncachedFirstLoadOfflineEnum
  connectedPath =
      _$universityExamViewManifestViewUncachedFirstLoadOfflineEnum_connectedPath;

  static Serializer<UniversityExamViewManifestViewUncachedFirstLoadOfflineEnum>
  get serializer =>
      _$universityExamViewManifestViewUncachedFirstLoadOfflineEnumSerializer;

  const UniversityExamViewManifestViewUncachedFirstLoadOfflineEnum._(
    String name,
  ) : super(name);

  static BuiltSet<UniversityExamViewManifestViewUncachedFirstLoadOfflineEnum>
  get values =>
      _$universityExamViewManifestViewUncachedFirstLoadOfflineEnumValues;
  static UniversityExamViewManifestViewUncachedFirstLoadOfflineEnum valueOf(
    String name,
  ) =>
      _$universityExamViewManifestViewUncachedFirstLoadOfflineEnumValueOf(name);
}
